const assert = require('node:assert/strict');
const offline = require('./offline.cjs');
const { checkLookup } = require('../../tests/lookup.cjs');

const lookup = (page, touch) => checkLookup(page, touch, {
  linkName: term => 'Open a Google search for ' + term + ' in a new tab',
  selection: '.state[aria-pressed=true]',
  count: '#stamp-count',
});

offline(async ({ newPage, url }) => {
  // === Slice 1: Desktop keyboard reachability, :focus-visible, focus return, ARIA tabs & Local names ===
  const page = await newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(url);

  const press = key => page.keyboard.press(key);
  const focused = async (locator, msg) =>
    assert.ok(await locator.evaluate(el => el.matches(':focus')), msg || String(locator));
  const hasVisibleOutline = async (locator, label) => {
    const info = await locator.evaluate(el => {
      const style = getComputedStyle(el);
      return {
        focusVisible: el.matches(':focus-visible'),
        outlineStyle: style.outlineStyle,
        outlineWidth: parseFloat(style.outlineWidth),
      };
    });
    assert.ok(
      info.focusVisible && info.outlineStyle !== 'none' && info.outlineWidth >= 2,
      `${label}: expected visible :focus-visible outline >= 2px, got ${JSON.stringify(info)}`
    );
  };

  const states = page.locator('#land').getByRole('button');
  assert.equal(await states.count(), 54, 'Expected all 54 Destinations reachable as buttons in #land');
  const profile = page.locator('#profile');
  const pins = page.locator('#markers').getByRole('button');

  // Accessible names on landmarks, dialogs, and controls
  assert.equal(await page.locator('#map').getAttribute('aria-label'), 'Western Europe map');
  assert.equal(await page.locator('#controls').getAttribute('aria-label'), 'Map controls');
  assert.equal(await page.locator('#legend').getAttribute('aria-label'), 'Country colour legend');
  for (const name of ['Zoom in', 'Zoom out', 'Reset view', 'Toggle 3D view', 'Reset stamps', 'Quiz', 'Mute sound']) {
    assert.ok(await page.getByRole('button', { name }).isVisible(), `Control missing accessible name: ${name}`);
  }

  // Every HUD & map control shows a clear >= 2px :focus-visible outline when focused via keyboard
  await states.last().focus();
  await press('Tab'); // enters #controls (Zoom in)
  await focused(page.getByRole('button', { name: 'Zoom in' }), 'Tab after #land should reach Zoom in');
  for (const name of ['Zoom in', 'Zoom out', 'Reset view', 'Toggle 3D view']) {
    const btn = page.getByRole('button', { name });
    await focused(btn, `Expected focus on ${name}`);
    await hasVisibleOutline(btn, name);
    await press('Tab');
  }
  // Toggle 3D view by keyboard
  const tiltBtn = page.getByRole('button', { name: 'Toggle 3D view' });
  await tiltBtn.focus();
  await press('Space');
  assert.equal(await tiltBtn.getAttribute('aria-pressed'), 'true', 'Space should enable 3D view');
  assert.equal(await page.evaluate(() => document.body.classList.contains('view-3d')), true);
  await press('Enter');
  assert.equal(await tiltBtn.getAttribute('aria-pressed'), 'false', 'Enter should disable 3D view');

  // Tab through HUD controls: Reset stamps, Quiz, Mute sound
  await page.getByRole('button', { name: 'Reset stamps' }).focus();
  await press('Tab'); // -> Quiz
  await focused(page.getByRole('button', { name: 'Quiz' }));
  await hasVisibleOutline(page.getByRole('button', { name: 'Quiz' }), 'Quiz');
  await press('Shift+Tab'); // -> Reset stamps
  await focused(page.getByRole('button', { name: 'Reset stamps' }));
  await hasVisibleOutline(page.getByRole('button', { name: 'Reset stamps' }), 'Reset stamps');
  await press('Tab'); // -> Quiz
  await press('Tab'); // -> Mute sound
  await focused(page.getByRole('button', { name: 'Mute sound' }));
  await hasVisibleOutline(page.getByRole('button', { name: 'Mute sound' }), 'Mute sound');
  await press('Space');
  assert.equal(await page.getByRole('button', { name: 'Mute sound' }).getAttribute('aria-pressed'), 'true');
  await press('Space');
  assert.equal(await page.getByRole('button', { name: 'Mute sound' }).getAttribute('aria-pressed'), 'false');

  // Quiz modal keyboard open + focus return on both Escape and Close button
  const startQuiz = page.getByRole('button', { name: 'Quiz' });
  const quizDialog = page.getByRole('dialog', { name: 'Western Europe Quiz' });
  await startQuiz.focus();
  await press('Enter');
  assert.ok(await quizDialog.isVisible(), 'Enter on Quiz should open dialog');
  await press('Tab');
  const firstChoice = quizDialog.getByRole('group', { name: 'Answer choices' }).getByRole('button').first();
  await focused(firstChoice, 'Tab inside Quiz should focus first choice');
  await hasVisibleOutline(firstChoice, 'Quiz choice');
  await press('Escape');
  await quizDialog.waitFor({ state: 'hidden' });
  await focused(startQuiz, 'Escape from Quiz must return focus to #start-quiz');

  await press('Space');
  assert.ok(await quizDialog.isVisible());
  await quizDialog.getByRole('button', { name: 'Close quiz' }).click();
  await quizDialog.waitFor({ state: 'hidden' });
  await focused(startQuiz, 'Closing Quiz via Close button must return focus to #start-quiz');

  // Keyboard navigation across Destinations, city pins, City card, Profile, and focus return
  await states.first().focus();
  await press('Tab');
  await focused(states.nth(1));
  await press('Space');
  await focused(pins.first(), 'Selecting Destination by keyboard should focus its first city pin');

  async function visibleFocus(target) {
    await focused(target);
    const box = await target.boundingBox();
    const map = await page.locator('#map').boundingBox();
    const panel = await profile.boundingBox();
    assert.ok(
      box.x >= map.x - 1 &&
      box.x + box.width <= (panel?.x ?? map.x + map.width) + 1 &&
      box.y >= map.y - 1 &&
      box.y + box.height <= map.y + map.height + 1,
      `Focused target outside visible map area: ${JSON.stringify({ box, map, panel })}`
    );
  }

  await press('Shift+Tab');
  await visibleFocus(states.last());
  await press('Tab');
  await visibleFocus(pins.first());
  await press('Tab');
  await focused(pins.nth(1));
  await press('Enter');
  const closeCity = profile.getByRole('button', { name: 'Close city' });
  assert.ok(await closeCity.isVisible(), 'Enter on city pin should open City card');
  await press('Escape');
  assert.ok(await closeCity.isHidden(), 'Escape should close City card');
  await focused(pins.nth(1), 'Escape from City card must return focus to city pin');
  await press('Space');
  assert.ok(await closeCity.isVisible(), 'Space on city pin should open City card');
  await closeCity.click();
  await focused(pins.nth(1), 'Clicking Close city must return focus to city pin');
  await press('Escape');
  assert.ok(await profile.isHidden(), 'Escape should close Profile');
  await focused(states.nth(1), 'Closing Profile must return focus to selected Destination');

  // Map keyboard zoom (+, -, 0) + focus return on Reset
  const width = async () => (await states.first().boundingBox()).width;
  const initial = await width();
  await press('+');
  assert.ok(await width() > initial, '+ key should zoom in');
  await press('-');
  assert.ok(Math.abs((await width()) - initial) < 1, '- key should zoom out');
  await press('Enter');
  await press('0');
  await focused(states.nth(1), 'Key 0 should reset view and return focus to selected Destination');
  assert.ok(Math.abs((await width()) - initial) < 1);

  // ARIA tablist/tab/tabpanel semantics + ArrowLeft/ArrowRight/Home/End + desktop Lookup link
  await press('Enter');
  const tabs = profile.getByRole('tab');
  assert.equal(await tabs.count(), 6);
  for (let steps = 0; steps < 25 && !(await page.locator('[role=tab]:focus').count()); steps++) await press('Tab');
  await focused(tabs.first(), 'Tab should reach first Submenu tab');
  await hasVisibleOutline(tabs.first(), 'First Submenu tab');
  await press('ArrowRight');
  await focused(tabs.nth(1));
  assert.equal(await profile.getByRole('tab', { selected: true }).innerText(), 'Specialties');
  await press('End');
  await focused(tabs.last());
  assert.equal(await profile.getByRole('tab', { selected: true }).innerText(), 'Universities');
  await press('Home');
  await focused(tabs.first());
  assert.equal(await profile.getByRole('tab', { selected: true }).innerText(), 'Attractions');
  await press('ArrowLeft');
  await focused(tabs.last());
  assert.equal(await profile.getByRole('tab', { selected: true }).innerText(), 'Universities');
  const panelId = await profile.getByRole('tabpanel').getAttribute('id');
  assert.equal(await tabs.last().getAttribute('aria-controls'), panelId);
  await press('Tab');
  const tabpanel = profile.getByRole('tabpanel', { name: 'Universities' });
  await focused(tabpanel, 'Tab from active tab should enter tabpanel');
  await hasVisibleOutline(tabpanel, 'Submenu tabpanel');
  await lookup(page, false);

  // Profile close button focus & return
  const closeProfile = profile.getByRole('button', { name: 'Back to map' });
  await closeProfile.focus();
  await press('Enter');
  assert.ok(await profile.isHidden());
  await focused(states.nth(1), 'Closing Profile via Back to map must return focus to selected Destination');

  // Local names carry proper BCP-47 <span lang="..."> across all 8 official languages
  const langSamples = [
    ['BE-BRU', [['fr', 'Bruxelles'], ['nl', 'Brussel']], null],
    ['NL-FR', [['fy', 'Fryslân']], ['Leeuwarden', [['fy', 'Ljouwert']]]],
    ['IE-L', [['ga', 'Laighin']], ['Dublin', [['ga', 'Baile Átha Cliath']]]],
    ['GB-WLS', [['cy', 'Cymru']], ['Cardiff', [['cy', 'Caerdydd']]]],
    ['GB-SCT', [['gd', 'Alba']], ['Edinburgh', [['gd', 'Dùn Èideann']]]],
    ['LU', [['lb', 'Lëtzebuerg'], ['de', 'Luxemburg']], ['Luxembourg', [['lb', 'Lëtzebuerg'], ['de', 'Luxemburg']]]],
  ];
  for (const [id, expectedDestLangs, cityCheck] of langSamples) {
    await page.locator(`path.state[data-id="${id}"]`).press('Enter');
    const actualDestLangs = await profile.locator('#state-local-names span[lang]')
      .evaluateAll(els => els.map(e => [e.lang, e.textContent]));
    for (const pair of expectedDestLangs) {
      assert.ok(
        actualDestLangs.some(([l, t]) => l === pair[0] && t === pair[1]),
        `${id}: expected <span lang="${pair[0]}">${pair[1]}</span> in ${JSON.stringify(actualDestLangs)}`
      );
    }
    if (cityCheck) {
      const [cityName, expectedCityLangs] = cityCheck;
      await profile.locator('#city-list').getByRole('button', { name: new RegExp(cityName) }).click();
      const actualCityLangs = await profile.locator('#city-card .city-local span[lang]')
        .evaluateAll(els => els.map(e => [e.lang, e.textContent]));
      for (const pair of expectedCityLangs) {
        assert.ok(
          actualCityLangs.some(([l, t]) => l === pair[0] && t === pair[1]),
          `${id} ${cityName}: expected <span lang="${pair[0]}">${pair[1]}</span> in ${JSON.stringify(actualCityLangs)}`
        );
      }
    }
  }
  await press('0');

  // Zoomed-in Tab/Shift+Tab keeps focused Destination inside visible map area
  await states.nth(1).focus();
  for (let i = 0; i < 5; i++) await press('+');
  await press('Tab');
  await visibleFocus(states.nth(2));
  await press('Shift+Tab');
  await visibleFocus(states.nth(1));

  // Shift+Tab during fly-to animation cancels flight and keeps target in view;
  // Enter transfers focus to first city pin without interrupting flight.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await press('0');
  await page.waitForTimeout(500);
  await states.first().press('Enter');
  await press('Shift+Tab');
  await page.waitForTimeout(500);
  await visibleFocus(states.last());

  await press('0');
  await page.waitForTimeout(500);
  await states.nth(5).focus();
  for (let i = 0; i < 6; i++) await press('+');
  await press('Enter');
  await focused(pins.first());
  await page.waitForTimeout(500);
  const framedDest = await states.nth(5).boundingBox();
  const panelLeft = (await profile.boundingBox()).x;
  assert.ok(
    Math.abs(framedDest.x + framedDest.width / 2 - panelLeft / 2) < 3,
    `Flight should centre selected Destination left of panel: ${JSON.stringify({ framedDest, panelLeft })}`
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // Pan the last city pin beneath the side panel, then Shift+Tab from Zoom in brings it back into view
  const lastPin = await pins.last().boundingBox();
  const edge = (await profile.boundingBox()).x;
  await page.mouse.move(50, 200);
  await page.mouse.down();
  await page.mouse.move(50 + edge + 60 - lastPin.x, 200);
  await page.mouse.up();
  assert.ok((await pins.last().boundingBox()).x > edge, 'Pin should be panned beneath side panel');
  await page.getByRole('button', { name: 'Zoom in' }).press('Shift+Tab');
  await visibleFocus(pins.last());

  // Completion certificate focus return (both auto-open at 54/54 and manual reopen via #stamp-count)
  await page.evaluate(() => {
    for (const p of document.querySelectorAll('path.state')) {
      if (p.dataset.id !== 'MC') tour.select(p.dataset.id);
    }
  });
  await page.locator('path.state[data-id="MC"]').press('Enter');
  const cert = page.getByRole('dialog', { name: /certificate/i });
  assert.ok(await cert.isVisible(), 'Certificate should open at 54 / 54');
  await press('Escape');
  await cert.waitFor({ state: 'hidden' });
  const certTrigger = page.getByRole('button', { name: 'View certificate' });
  await focused(certTrigger, 'Closing auto-opened Completion certificate must return focus to certificate trigger');

  await press('Tab'); // -> Reset stamps
  await press('Shift+Tab'); // -> View certificate
  await hasVisibleOutline(certTrigger, 'View certificate trigger');
  await press('Enter');
  assert.ok(await cert.isVisible(), 'Enter on View certificate must reopen certificate');
  const certCloseBtn = cert.getByRole('button', { name: 'Back to map' });
  await certCloseBtn.focus();
  await press('Enter');
  await cert.waitFor({ state: 'hidden' });
  await focused(certTrigger, 'Closing reopened Completion certificate must return focus to certificate trigger');

  // === Slice 2: Mobile touch gestures, Monaco Inset & Brussels callout, Bottom sheet & touch Lookup ===
  const phone = await newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 780 } });
  await phone.goto(url);

  const session = await phone.context().newCDPSession(phone);
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const sheet = phone.locator('#profile');

  // Touch drag pan moves the map without opening profile or selecting text
  const naq = phone.locator('path.state[data-id="FR-NAQ"]');
  const naqBox = () => naq.boundingBox();
  const before = await naqBox();
  const dragX = Math.round(before.x + before.width / 2);
  const dragY = Math.round(before.y + before.height / 2);
  await touch('touchStart', { x: dragX, y: dragY });
  await touch('touchMove', { x: dragX + 45, y: dragY });
  await touch('touchEnd');
  assert.ok((await naqBox()).x > before.x + 38, 'Touch drag should pan map right');
  assert.ok(await sheet.isHidden(), 'Touch drag must not open profile');
  assert.equal(await phone.evaluate(() => getSelection().toString()), '', 'Touch drag must not select text');

  // Two-finger pinch zoom expands the map > 1.8x without opening profile or selecting text
  await touch('touchStart', { x: 140, y: 360 }, { x: 220, y: 360 });
  await touch('touchMove', { x: 95, y: 360 }, { x: 265, y: 360 });
  await touch('touchEnd');
  assert.ok((await naqBox()).width > before.width * 1.8, 'Two-finger pinch should zoom map');
  assert.ok(await sheet.isHidden(), 'Pinch zoom must not open profile');
  assert.equal(await phone.evaluate(() => getSelection().toString()), '', 'Pinch zoom must not select text');

  // Reset and touch tap Main map Destination -> opens Bottom sheet
  await phone.getByRole('button', { name: 'Reset view' }).tap();
  const tapBox = await naqBox();
  await phone.touchscreen.tap(Math.round(tapBox.x + tapBox.width / 2), Math.round(tapBox.y + tapBox.height / 2));
  assert.ok(await sheet.isVisible(), 'Touch tap on Main map Destination should open Bottom sheet');
  const halfBounds = await sheet.boundingBox();
  assert.ok(
    halfBounds.width === 360 && halfBounds.y >= 390 && Math.abs(halfBounds.y + halfBounds.height - 780) <= 1,
    `Expected Bottom sheet along lower edge of 360x780 phone, got ${JSON.stringify(halfBounds)}`
  );

  // Bottom sheet handle: tap toggles expand & collapse, swipe down collapses then closes
  const handle = sheet.locator('#sheet-handle');
  assert.ok(await handle.isVisible(), 'Bottom sheet drag/expand handle should be visible on phone');
  assert.equal(await handle.getAttribute('aria-expanded'), 'false');
  await handle.tap();
  assert.equal(await handle.getAttribute('aria-expanded'), 'true', 'Tapping handle should expand Bottom sheet');
  const expandedBounds = await sheet.boundingBox();
  assert.ok(
    expandedBounds.height > halfBounds.height + 100 && expandedBounds.y > 68,
    `Expanded Bottom sheet should grow cleanly below HUD: ${JSON.stringify({ halfBounds, expandedBounds })}`
  );
  // Controls stay non-overlapping with HUD & sheet when expanded
  const expandedOverlap = await phone.evaluate(() => {
    const hud = document.getElementById('hud').getBoundingClientRect();
    const ctrl = document.getElementById('controls').getBoundingClientRect();
    const prof = document.getElementById('profile').getBoundingClientRect();
    return {
      overlapsHud: ctrl.top < hud.bottom - 1,
      overlapsSheet: ctrl.bottom > prof.top + 1,
      offscreen: ctrl.left < 0 || ctrl.right > innerWidth,
    };
  });
  assert.deepEqual(expandedOverlap, { overlapsHud: false, overlapsSheet: false, offscreen: false },
    `Controls must not overlap HUD or expanded Bottom sheet: ${JSON.stringify(expandedOverlap)}`);

  // Swipe down on handle collapses expanded Bottom sheet back to half height
  const hb1 = await handle.boundingBox();
  const hx1 = Math.round(hb1.x + hb1.width / 2);
  const hy1 = Math.round(hb1.y + hb1.height / 2);
  await touch('touchStart', { x: hx1, y: hy1 });
  await touch('touchMove', { x: hx1, y: hy1 + 70 });
  await touch('touchEnd');
  assert.equal(await handle.getAttribute('aria-expanded'), 'false', 'Swiping down on expanded handle should collapse sheet');
  assert.ok(await sheet.isVisible(), 'Collapsing from expanded should keep Bottom sheet open');

  // Swipe up on handle expands again, then tap handle collapses
  const hb2 = await handle.boundingBox();
  const hx2 = Math.round(hb2.x + hb2.width / 2);
  const hy2 = Math.round(hb2.y + hb2.height / 2);
  await touch('touchStart', { x: hx2, y: hy2 });
  await touch('touchMove', { x: hx2, y: hy2 - 70 });
  await touch('touchEnd');
  assert.equal(await handle.getAttribute('aria-expanded'), 'true', 'Swiping up on handle should expand sheet');
  await handle.tap();
  assert.equal(await handle.getAttribute('aria-expanded'), 'false', 'Tapping expanded handle should collapse sheet');

  // Touch tabs, touch Lookup links (via unmodified ../../tests/lookup.cjs), touch city pin & drag-on-pin pan
  await sheet.getByRole('tab', { name: 'Transport' }).tap();
  assert.ok(await sheet.getByRole('tabpanel', { name: 'Transport' }).isVisible());
  await lookup(phone, true);

  const pin = phone.locator('#markers .pin').first();
  await pin.tap();
  assert.ok(await sheet.locator('#city-card').isVisible(), 'Tapping city pin should open City card');
  await sheet.getByRole('button', { name: 'Close city' }).tap();
  assert.ok(await sheet.locator('#city-card').isHidden());

  // Button zoom keeps selected Destination centered above Bottom sheet
  const framed = await naqBox();
  await phone.getByRole('button', { name: 'Zoom in' }).tap();
  await phone.getByRole('button', { name: 'Zoom in' }).tap();
  const afterZoom = await naqBox();
  assert.ok(afterZoom.width > framed.width * 1.9, 'Double Zoom in tap should enlarge selected Destination');
  assert.ok(
    Math.abs((afterZoom.y + afterZoom.height / 2) - (framed.y + framed.height / 2)) < 3,
    `Zoom should keep selected Destination centered above Bottom sheet: ${JSON.stringify({ framed, afterZoom })}`
  );

  // Drag starting on a city pin pans the map without opening City card
  const pinStart = await pin.boundingBox();
  const pinCenter = { x: Math.round(pinStart.x + pinStart.width / 2), y: Math.round(pinStart.y + pinStart.height / 2) };
  await touch('touchStart', pinCenter);
  await touch('touchMove', { x: pinCenter.x + 35, y: pinCenter.y });
  await touch('touchEnd');
  assert.ok((await pin.boundingBox()).x > pinStart.x + 28, 'Dragging on a city pin should pan map');
  assert.ok(await sheet.locator('#city-card').isHidden(), 'Dragging on a city pin must not open City card');

  // Swipe down on collapsed handle closes Bottom sheet
  const hb3 = await handle.boundingBox();
  const hx3 = Math.round(hb3.x + hb3.width / 2);
  const hy3 = Math.round(hb3.y + hb3.height / 2);
  await touch('touchStart', { x: hx3, y: hy3 });
  await touch('touchMove', { x: hx3, y: hy3 + 95 });
  await touch('touchEnd');
  assert.ok(await sheet.isHidden(), 'Swiping down on collapsed Bottom sheet handle should close profile');

  // Touch tap Monaco Inset & Brussels callout on phone
  const insetBox = await phone.locator('#frames rect').boundingBox();
  await phone.touchscreen.tap(Math.round(insetBox.x + insetBox.width / 2), Math.round(insetBox.y + insetBox.height / 2));
  assert.ok(await sheet.isVisible(), 'Tapping Monaco Inset should open Monaco Bottom sheet');
  assert.equal(await sheet.locator('#state-name').innerText(), 'Monaco');
  await sheet.getByRole('button', { name: 'Back to map' }).tap();
  assert.ok(await sheet.isHidden());

  const bruLabelBox = await phone.locator('#labels text[data-id="BE-BRU"]').boundingBox();
  await phone.touchscreen.tap(Math.round(bruLabelBox.x + bruLabelBox.width / 2), Math.round(bruLabelBox.y + bruLabelBox.height / 2));
  assert.ok(await sheet.isVisible(), 'Tapping Brussels callout should open Brussels Bottom sheet');
  assert.equal(await sheet.locator('#state-name').innerText(), 'Brussels');
  await sheet.getByRole('button', { name: 'Back to map' }).tap();

  // Breakpoint check: 768px viewport also opens profile as a Bottom sheet
  await phone.setViewportSize({ width: 768, height: 900 });
  await phone.locator('path.state[data-id="LU"]').evaluate(el => window.tour.select(el.dataset.id));
  const tabletBounds = await sheet.boundingBox();
  assert.ok(
    tabletBounds.width === 768 && tabletBounds.y >= 450 && Math.abs(tabletBounds.y + tabletBounds.height - 900) <= 1,
    `Expected Bottom sheet at 768px width, got ${JSON.stringify(tabletBounds)}`
  );
  await phone.close();

  // === Slice 3: Responsive layout bounds, zero overlap/clipping & reduced motion across viewports ===
  const viewports = [
    { name: 'desktop 1280x800', width: 1280, height: 800, isMobile: false },
    { name: 'phone 390x844', width: 390, height: 844, isMobile: true },
    { name: 'phone 360x780', width: 360, height: 780, isMobile: true },
    { name: 'tight phone 320x620', width: 320, height: 620, isMobile: true },
  ];
  for (const vp of viewports) {
    const vpPage = await newPage({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile,
      reducedMotion: 'reduce',
    });
    await vpPage.goto(url);

    const layout = await vpPage.evaluate(() => {
      const rect = el => {
        const b = el.getBoundingClientRect();
        return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height };
      };
      const overlaps = (a, b) =>
        a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 &&
        a.x + 1 < b.r && a.r - 1 > b.x && a.y + 1 < b.b && a.b - 1 > b.y;
      const inBounds = r =>
        r.x >= -0.5 && r.y >= -0.5 && r.r <= innerWidth + 0.5 && r.b <= innerHeight + 0.5;

      const hud = document.getElementById('hud');
      const hudBox = rect(hud);
      const hudKids = [...hud.children]
        .filter(el => getComputedStyle(el).display !== 'none')
        .map(el => ({ id: el.id, box: rect(el) }));
      const hudKidOverlaps = [];
      for (let i = 0; i < hudKids.length; i++) {
        for (let j = i + 1; j < hudKids.length; j++) {
          if (overlaps(hudKids[i].box, hudKids[j].box)) {
            hudKidOverlaps.push(`${hudKids[i].id}<->${hudKids[j].id}`);
          }
        }
      }

      const legend = rect(document.getElementById('legend'));
      const controls = rect(document.getElementById('controls'));
      const inset = rect(document.querySelector('#frames rect'));
      const land = rect(document.getElementById('land'));
      const insetTop = document.elementFromPoint(inset.x + inset.w / 2, inset.y + inset.h / 2);

      return {
        overflowX: document.documentElement.scrollWidth > innerWidth,
        hudOverflow: hud.scrollWidth > hud.clientWidth || hud.scrollHeight > hud.clientHeight,
        hudKidOverlaps,
        hudInBounds: inBounds(hudBox),
        legendInBounds: inBounds(legend),
        controlsInBounds: inBounds(controls),
        insetInBounds: inBounds(inset),
        landInBounds: land.y >= hudBox.b - 1 && land.b <= legend.y + 2 && land.x >= -1 && land.r <= innerWidth + 1,
        legendOverlapsHud: overlaps(legend, hudBox),
        controlsOverlapsHud: overlaps(controls, hudBox),
        legendOverlapsControls: overlaps(legend, controls),
        insetOverlapsControls: overlaps(inset, controls),
        insetOverlapsLegend: overlaps(inset, legend),
        insetHitIsMonaco: insetTop?.dataset?.id === 'MC',
        mapTransition: getComputedStyle(document.getElementById('map')).transitionDuration,
      };
    });

    assert.equal(layout.overflowX, false, `${vp.name}: unexpected horizontal overflow`);
    assert.equal(layout.hudOverflow, false, `${vp.name}: #hud overflowed`);
    assert.deepEqual(layout.hudKidOverlaps, [], `${vp.name}: overlapping #hud children`);
    assert.ok(layout.hudInBounds, `${vp.name}: #hud clipped outside viewport`);
    assert.ok(layout.legendInBounds, `${vp.name}: #legend clipped outside viewport`);
    assert.ok(layout.controlsInBounds, `${vp.name}: #controls clipped outside viewport`);
    assert.ok(layout.insetInBounds, `${vp.name}: Monaco Inset clipped outside viewport`);
    assert.ok(layout.landInBounds, `${vp.name}: tall map clipped behind HUD or legend`);
    assert.equal(layout.legendOverlapsHud, false, `${vp.name}: #legend overlaps #hud`);
    assert.equal(layout.controlsOverlapsHud, false, `${vp.name}: #controls overlaps #hud`);
    assert.equal(layout.legendOverlapsControls, false, `${vp.name}: #legend overlaps #controls`);
    assert.equal(layout.insetOverlapsControls, false, `${vp.name}: Monaco Inset covered by #controls`);
    assert.equal(layout.insetOverlapsLegend, false, `${vp.name}: Monaco Inset covered by #legend`);
    assert.equal(layout.insetHitIsMonaco, true, `${vp.name}: Monaco Inset centre must be directly clickable/tappable`);
    assert.equal(layout.mapTransition, '0s', `${vp.name}: reduced motion must disable map transitions`);

    // Open a Destination on this viewport and verify zero overflow / zero control overlap
    if (vp.isMobile) {
      const mc = await vpPage.locator('#frames rect').boundingBox();
      await vpPage.touchscreen.tap(Math.round(mc.x + mc.width / 2), Math.round(mc.y + mc.height / 2));
    } else {
      await vpPage.locator('path.state[data-id="MC"]').press('Enter');
    }
    const openCheck = await vpPage.evaluate(mobile => {
      const rect = el => {
        const b = el.getBoundingClientRect();
        return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: b.width, h: b.height };
      };
      const overlaps = (a, b) =>
        a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 &&
        a.x + 1 < b.r && a.r - 1 > b.x && a.y + 1 < b.b && a.b - 1 > b.y;
      const hud = rect(document.getElementById('hud'));
      const prof = rect(document.getElementById('profile'));
      const ctrl = rect(document.getElementById('controls'));
      return {
        overflowX: document.documentElement.scrollWidth > innerWidth,
        profileOverflowX: document.getElementById('profile').scrollWidth > document.getElementById('profile').clientWidth,
        isSheet: mobile ? (Math.abs(prof.w - innerWidth) <= 1 && Math.abs(prof.b - innerHeight) <= 1) : prof.w < innerWidth,
        ctrlOverlapsHud: overlaps(ctrl, hud),
        ctrlOverlapsProfile: overlaps(ctrl, prof),
        reducedAnimations: document.getAnimations().length,
      };
    }, vp.isMobile);
    assert.equal(openCheck.overflowX, false, `${vp.name} (open): horizontal overflow`);
    assert.equal(openCheck.profileOverflowX, false, `${vp.name} (open): #profile horizontal overflow`);
    assert.equal(openCheck.isSheet, true, `${vp.name} (open): wrong profile container geometry`);
    assert.equal(openCheck.ctrlOverlapsHud, false, `${vp.name} (open): #controls overlaps #hud`);
    assert.equal(openCheck.ctrlOverlapsProfile, false, `${vp.name} (open): #controls overlaps #profile`);
    assert.equal(openCheck.reducedAnimations, 0, `${vp.name} (open): reduced motion must suppress animations`);

    await vpPage.close();
  }

  console.log('A11y & touch suite OK: keyboard, focus return, ARIA tabs, Local names, touch gestures, Bottom sheet, Lookup links, responsive fit & reduced motion passed.');
});
