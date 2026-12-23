const assert = require('node:assert/strict');
const offline = require('./offline.cjs');
const { checkLinks, checkLookup } = require('../../tests/lookup.cjs');

const EXPECTED_IDS = [
  'BE-BRU', 'BE-VAN', 'BE-VBR', 'BE-VLI', 'BE-VOV', 'BE-VWV',
  'BE-WBR', 'BE-WHT', 'BE-WLG', 'BE-WLX', 'BE-WNA',
  'FR-ARA', 'FR-BFC', 'FR-BRE', 'FR-COR', 'FR-CVL', 'FR-GES',
  'FR-HDF', 'FR-IDF', 'FR-NAQ', 'FR-NOR', 'FR-OCC', 'FR-PAC', 'FR-PDL',
  'GB-EE', 'GB-EMD', 'GB-LND', 'GB-NEE', 'GB-NIR', 'GB-NWE',
  'GB-SCT', 'GB-SEE', 'GB-SWE', 'GB-WLS', 'GB-WMD', 'GB-YTH',
  'IE-C', 'IE-L', 'IE-M', 'IE-U', 'LU', 'MC',
  'NL-DR', 'NL-FL', 'NL-FR', 'NL-GE', 'NL-GR', 'NL-LI',
  'NL-NB', 'NL-NH', 'NL-OV', 'NL-UT', 'NL-ZE', 'NL-ZH',
];
const MAIN_CITY_IDS = new Set([
  'GB-EE', 'GB-EMD', 'GB-NEE', 'GB-NWE', 'GB-SEE', 'GB-SWE', 'GB-WMD', 'GB-YTH',
  'IE-C', 'IE-L', 'IE-M', 'IE-U',
]);
const TAB_NAMES = [
  'Attractions',
  'Specialties',
  'Transport',
  'Landscapes',
  'Natural resources',
  'Universities',
];

offline(async ({ newPage, url }) => {
  const page = await newPage({ hasTouch: true, viewport: { width: 1280, height: 800 } });
  await page.goto(url);

  // Zero external links before opening any profile
  assert.equal(await page.locator('[src],[href]').count(), 0);

  const populated = await page.evaluate(() => Object.values(profiles));
  assert.deepEqual(populated.map(d => d.id).sort(), EXPECTED_IDS);

  const profile = page.locator('#profile');
  const tabs = profile.getByRole('tablist').getByRole('tab');
  const entry = profile.getByRole('tabpanel');
  const visit = id => page.locator(`.state[data-id="${id}"]`).press('Enter');
  const art = new Set();

  for (const dest of populated) {
    await visit(dest.id);
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    assert.ok(await profile.isVisible(), `${dest.id}: profile should open`);

    // Country & English name
    const headerText = await profile.locator('#dest-country').innerText();
    assert.ok(headerText.includes(dest.id) && headerText.includes(dest.country), `${dest.id}: missing country header`);
    assert.equal(await profile.locator('#state-name').innerText(), dest.name);

    // Local names with <span lang="..."> ONLY when differing from English
    const localSpans = profile.locator('#state-local-names span[lang]');
    const expectedLocals = dest.localNames || [];
    assert.equal(await localSpans.count(), expectedLocals.length, `${dest.id}: local name span count`);
    for (let i = 0; i < expectedLocals.length; i++) {
      assert.equal(await localSpans.nth(i).getAttribute('lang'), expectedLocals[i].lang);
      assert.equal(await localSpans.nth(i).innerText(), expectedLocals[i].name);
      assert.notEqual(expectedLocals[i].name.toLowerCase(), dest.name.toLowerCase());
    }

    // Capital vs Main city labelling (never call a Main city a capital)
    const cityHeading = await profile.locator('#city-heading').innerText();
    if (MAIN_CITY_IDS.has(dest.id)) {
      assert.match(cityHeading, /Main city/i, `${dest.id}: expected Main city heading`);
      assert.doesNotMatch(cityHeading, /Capital/i, `${dest.id}: must never call Main city a capital`);
    } else {
      assert.match(cityHeading, /Capital/i, `${dest.id}: expected Capital heading`);
      assert.doesNotMatch(cityHeading, /Main city/i, `${dest.id}: unexpected Main city label`);
    }

    // Ulster explicitly notes Cavan, Donegal, Monaghan and Northern Ireland
    if (dest.id === 'IE-U') {
      const fullText = await profile.innerText();
      for (const word of ['Cavan', 'Donegal', 'Monaghan', 'Northern Ireland']) {
        assert.ok(fullText.includes(word), `IE-U profile missing ${word}`);
      }
    }

    // Landmark badge populated from profile data (headed "Landmark" until 3D dioramas land)
    const lmText = await profile.locator('#state-landmark').innerText();
    assert.equal(await profile.locator('#state-landmark b').innerText(), 'LANDMARK', `${dest.id}: landmark badge heading`);
    assert.ok(lmText.includes(dest.landmark.name), `${dest.id}: missing landmark badge`);
    if (dest.id === 'GB-LND') {
      assert.equal(dest.landmark.type, 'big_ben', 'London must use dedicated big_ben landmark drawing type');
      assert.ok(lmText.includes('Big Ben'), 'London landmark badge must show Big Ben');
    }
    if (dest.id === 'GB-NIR') {
      assert.ok(dest.cities.some(c => c.name === 'Derry/Londonderry'), 'Northern Ireland must include Derry/Londonderry');
    }

    // No links inside buttons or tabs
    assert.equal(await profile.locator('button a, [role=tab] a').count(), 0);

    // Lookup links on header + active tab via shared tests/lookup.cjs
    const seen = new Set(await checkLinks(
      profile,
      dest.lookupTerms,
      '#state-tagline, #state-landmark span, #state-entry p, #state-entry li',
      true
    ));

    // All 6 ARIA tabs, Attractions default, British English captions, unique SVG postcards
    assert.deepEqual(await tabs.allInnerTexts(), TAB_NAMES);
    const categories = [
      dest.attractions,
      dest.specialties,
      [dest.transport],
      dest.landscapes,
      dest.resources,
      dest.universities,
    ];
    for (const [i, items] of categories.entries()) {
      if (i) await tabs.nth(i - 1).press('ArrowRight');
      assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true');
      assert.equal(await entry.getAttribute('aria-labelledby'), await tabs.nth(i).getAttribute('id'));
      const rendered = await checkLinks(entry, dest.lookupTerms, 'p, li', true);
      assert.equal(rendered[0], dest.name, `${dest.id} tab ${i}: caption should link Destination name`);
      rendered.forEach(term => seen.add(term));

      const description = await entry.innerText();
      if (i === 1) {
        assert.ok(description.includes('favourites'), `${dest.id}: Specialties caption should use British English`);
      }
      for (const value of items.flatMap(item => typeof item === 'string' ? [item] : [item.name, item.description])) {
        assert.ok(description.includes(value), `${dest.id} tab ${i}: missing ${value}`);
      }
      art.add(await entry.locator('svg').evaluate(svg => svg.outerHTML));
    }
    assert.deepEqual(seen, new Set(dest.lookupTerms), `${dest.id}: every lookupTerm should render at least once`);
    await tabs.last().press('Home');
    assert.equal(await tabs.first().getAttribute('aria-selected'), 'true');

    // City markers projected & unobstructed, compact City cards, Capital/Main city/District labels
    const markers = page.locator('#markers [role=button]');
    assert.equal(await markers.count(), dest.cities.length);
    for (const [i, city] of dest.cities.entries()) {
      const marker = markers.nth(i);
      const expectedAria = city.capital
        ? `${city.name}, capital`
        : city.mainCity
          ? `${city.name}, main city`
          : city.district
            ? `${city.name}, district`
            : city.name;
      assert.equal(await marker.getAttribute('aria-label'), expectedAria);

      const pin = marker.locator('.pin');
      assert.ok(await pin.evaluate(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest('[role=button]') === el.closest('[role=button]');
      }), `${dest.id} ${city.name}: pin obscured`);

      await marker.press('Enter');
      const card = profile.locator('#city-card');
      assert.ok(await card.isVisible(), `${dest.id} ${city.name}: city card should open`);
      const cardText = await card.innerText();
      if (city.capital) assert.match(cardText, /Capital/);
      if (city.mainCity) {
        assert.match(cardText, /Main city/);
        assert.doesNotMatch(cardText, /\bCapital\b/i);
      }
      if (city.district) {
        assert.match(cardText, /District/i);
        const btnText = await profile.locator('#city-list button').nth(i).innerText();
        assert.match(btnText, /district/i, 'Monte Carlo button should label district');
      }

      // City local names with <span lang>
      const cityLocalSpans = card.locator('.city-local span[lang]');
      const expectedCityLocals = city.localNames || [];
      assert.equal(await cityLocalSpans.count(), expectedCityLocals.length);
      for (let j = 0; j < expectedCityLocals.length; j++) {
        assert.equal(await cityLocalSpans.nth(j).getAttribute('lang'), expectedCityLocals[j].lang);
        assert.equal(await cityLocalSpans.nth(j).innerText(), expectedCityLocals[j].name);
      }

      const cityLinks = await checkLinks(
        card,
        [...dest.lookupTerms, ...city.lookupTerms],
        'h3, div',
        true
      );
      assert.ok(city.lookupTerms.every(term => cityLinks.includes(term)), `${dest.id} ${city.name}: missing city lookup terms`);
      for (const value of [city.name, ...city.attractions, ...city.specialties, city.transport]) {
        assert.ok(cardText.includes(value), `${dest.id} ${city.name}: card missing ${value}`);
      }
    }

    // Escape closes City card first without closing profile
    await page.keyboard.press('Escape');
    assert.ok(await profile.locator('#city-card').isHidden(), `${dest.id}: Escape should close city card`);
    assert.ok(await profile.isVisible(), `${dest.id}: profile should stay open after closing city card`);
  }

  // Every Destination x Submenu postcard SVG is distinct (54 x 6 = 324)
  assert.equal(art.size, populated.length * TAB_NAMES.length);

  // Explicit Benelux verification: Country-qualified names, official Capitals & Local names
  for (const [id, qualifiedName] of [
    ['NL-LI', 'Limburg (Netherlands)'],
    ['BE-VLI', 'Limburg (Belgium)'],
    ['BE-WLX', 'Luxembourg (Belgium)'],
  ]) {
    await visit(id);
    assert.equal(await profile.locator('#state-name').innerText(), qualifiedName);
    const captionLink = entry.locator('p a').first();
    assert.equal(await captionLink.innerText(), qualifiedName);
  }
  await visit('NL-NH');
  const nhButtons = await profile.locator('#city-list button').allInnerTexts();
  assert.ok(nhButtons.includes('★ Haarlem'), `North Holland must star Haarlem as Capital, got ${nhButtons}`);
  assert.ok(nhButtons.includes('Amsterdam'), `North Holland must list Amsterdam as a non-capital Popular city, got ${nhButtons}`);
  await visit('NL-ZH');
  const zhButtons = await profile.locator('#city-list button').allInnerTexts();
  assert.ok(zhButtons.includes('★ The Hague'), `South Holland must star The Hague as Capital, got ${zhButtons}`);
  assert.ok(zhButtons.includes('Rotterdam'), `South Holland must list Rotterdam as a non-capital Popular city, got ${zhButtons}`);
  await visit('BE-BRU');
  assert.ok((await profile.locator('#state-landmark').innerText()).includes('Atomium'));
  assert.deepEqual(
    await profile.locator('#state-local-names span[lang]').evaluateAll(els => els.map(e => [e.lang, e.textContent])),
    [['fr', 'Bruxelles'], ['nl', 'Brussel']]
  );
  await visit('NL-FR');
  assert.deepEqual(
    await profile.locator('#state-local-names span[lang]').evaluateAll(els => els.map(e => [e.lang, e.textContent])),
    [['fy', 'Fryslân']]
  );

  // Accented Lookup terms & Unicode word-boundary check through real UI rendering
  await visit('IE-C');
  await tabs.nth(2).click(); // Transport tab has "Iarnród Éireann"
  const accentedLink = entry.getByRole('link', { name: /Iarnród Éireann/ });
  assert.equal(await accentedLink.count(), 1, 'Accented Lookup term Iarnród Éireann must link');
  assert.equal(
    await accentedLink.getAttribute('href'),
    'https://www.google.com/search?q=' + encodeURIComponent('Iarnród Éireann')
  );
  // French accented Lookup term & dedicated Eiffel Tower landmark in Île-de-France
  await visit('FR-IDF');
  await tabs.first().click();
  assert.ok((await profile.locator('#state-landmark').innerText()).includes('Eiffel Tower'));
  const idfLink = entry.getByRole('link', { name: /Île-de-France/ });
  assert.ok((await idfLink.count()) >= 1, 'Accented Lookup term Île-de-France must link');
  assert.equal(
    await idfLink.first().getAttribute('href'),
    'https://www.google.com/search?q=' + encodeURIComponent('Île-de-France')
  );
  // Prove Unicode word boundaries recognise accented letters as word characters in rendered DOM
  const unicodePage = await newPage({ viewport: { width: 1280, height: 800 } });
  await unicodePage.goto(url);
  await unicodePage.evaluate(() => {
    profiles['LU'].tagline = 'Ride Éireann through Ösling and café.';
    profiles['LU'].lookupTerms = ['ireann', 'sling', 'caf', 'Éireann', 'Ösling'];
  });
  await unicodePage.locator('.state[data-id="LU"]').press('Enter');
  assert.deepEqual(
    await unicodePage.locator('#state-tagline a').allTextContents(),
    ['Éireann', 'Ösling'],
    'Unicode word boundaries must prevent partial matches beside accented letters'
  );
  await unicodePage.close();

  // Shared checkLookup (keyboard + touch) opens Google in new tab without changing state
  await visit('LU');
  await tabs.first().click();
  await entry.focus();
  const countSelector = (await page.locator('#stamp-count').count()) ? '#stamp-count' : '#brand';
  const lookupSpec = {
    linkName: term => `Open a Google search for ${term} in a new tab`,
    selection: '.state[aria-pressed=true]',
    count: countSelector,
  };
  await checkLookup(page, false, lookupSpec);
  await checkLookup(page, true, lookupSpec);

  // Chosen tab persists across Destination changes
  await tabs.first().press('End');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true');
  await visit('MC');
  assert.equal(await tabs.last().getAttribute('aria-selected'), 'true', 'Active tab should persist across destinations');
  await tabs.last().press('Home');

  // Text selection & copy as plain text (without decorative SVG text); controls remain non-selectable
  const tagline = profile.locator('#state-tagline');
  const box = await tagline.boundingBox();
  await page.mouse.move(box.x + 2, box.y + 8);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 8, { steps: 5 });
  await page.mouse.up();
  const selected = await page.evaluate(() => getSelection().toString());
  assert.ok(selected.trim().length > 3, 'Should be able to select informational text');
  await page.keyboard.press('ControlOrMeta+c');
  await page.evaluate(() => {
    const ta = document.createElement('textarea');
    ta.id = 'copy-probe';
    document.body.appendChild(ta);
    ta.focus();
  });
  await page.keyboard.press('ControlOrMeta+v');
  const pasted = await page.locator('#copy-probe').inputValue();
  assert.equal(pasted, selected);
  await page.locator('#copy-probe').evaluate(el => el.remove());

  // Selecting across #state-entry must NOT include decorative SVG postmark text (e.g. "MC")
  const entrySelection = await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('state-entry'));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return sel.toString();
  });
  assert.ok(entrySelection.includes('Oceanographic Museum'), 'Informational list text should be selectable');
  assert.doesNotMatch(entrySelection, /(?:^|\s)MC(?:\s|$)/, 'Decorative SVG postmark text must not be selected');
  assert.equal(await page.locator('#map').evaluate(el => getComputedStyle(el).userSelect), 'none');
  assert.equal(await profile.locator('#profile-close').evaluate(el => getComputedStyle(el).userSelect), 'none');
  assert.equal(await tabs.first().evaluate(el => getComputedStyle(el).userSelect), 'none');
  assert.equal(await entry.locator('svg').evaluate(el => getComputedStyle(el).userSelect), 'none');

  // Graceful fallback for an unpopulated Destination (before remaining content tickets land)
  const unpopulated = await page.evaluate(() => {
    const el = [...document.querySelectorAll('#land .state')].find(p => !profiles[p.dataset.id]);
    return el ? { id: el.dataset.id, name: el.getAttribute('aria-label') } : null;
  });
  if (unpopulated) {
    await visit(unpopulated.id);
    assert.ok(await profile.isVisible(), 'Fallback profile should open cleanly for unpopulated destination');
    assert.equal(await profile.locator('#state-name').innerText(), unpopulated.name);
    assert.equal(await page.locator('#markers [role=button]').count(), 0);
    assert.ok((await entry.innerText()).includes(unpopulated.name));
  }

  // Mobile bottom sheet + Monaco Inset pins tappable
  await page.setViewportSize({ width: 375, height: 700 });
  await visit('MC');
  for (const [i, city] of populated.find(d => d.id === 'MC').cities.entries()) {
    await page.locator('#markers .pin').nth(i).tap();
    assert.ok((await profile.locator('#city-card').innerText()).includes(city.name));
  }
  assert.ok((await profile.boundingBox()).y >= 350, 'Profile should render as mobile bottom sheet');
  assert.ok(await profile.evaluate(el => el.scrollWidth <= el.clientWidth), 'No horizontal overflow on mobile');
  await profile.getByRole('button', { name: 'Back to map' }).tap();
  assert.ok(await profile.isHidden());
  assert.equal(await page.locator('#markers [role=button]').count(), 0);

  console.log(`Profile suite OK: all ${populated.length} profiles, local names, tabs, postcards, cities, lookup links, selection & fallback passed.`);
});
