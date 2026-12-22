const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

async function checkLinks(container, terms) {
  const links = await container.locator('a').evaluateAll(nodes => nodes.map(a => ({
    term:a.textContent, href:a.getAttribute('href'), target:a.target, rel:a.rel,
    label:a.getAttribute('aria-label'), title:a.title,
    onControl:!!a.closest('button,[role=button],[role=tab]')
  })));
  for (const link of links) {
    assert.ok(terms.includes(link.term),link.term);
    assert.equal(link.href,'https://www.google.com/search?q=' + encodeURIComponent(link.term));
    assert.equal(link.target,'_blank');
    assert.equal(link.rel,'noopener noreferrer');
    assert.ok(link.title.includes('Google') && link.title.includes(link.term));
    assert.equal(link.label,link.title);
    assert.ok(!link.onControl);
  }
  return links.map(link => link.term);
}

offline(async ({newPage,url}) => {
  const page = await newPage({hasTouch:true});
  await page.goto(url);
  const states = await page.evaluate(() => Object.values(profiles));
  assert.equal(states.length,51);
  const profile = page.locator('#profile');
  const visit = s => page.locator(`.state[data-id="${s.id}"]`).press('Enter');
  const art = new Set();
  const tabs = profile.getByRole('tablist').getByRole('tab');
  const entry = profile.getByRole('tabpanel');
  for (const s of states) {
    await visit(s);
    const seen = new Set(await checkLinks(profile,s.lookupTerms));
    assert.equal(await profile.locator('button a,[role=tab] a').count(),0);
    if (s.id === 'CA') {
      assert.deepEqual(await profile.locator('#state-tagline a').allTextContents(),['Pacific','Sierra']);
      assert.deepEqual(await entry.locator('li a').allTextContents(),s.attractions);
    }
    if (s.id === 'AK') {
      assert.deepEqual(await profile.locator('a').allTextContents(),
        ['Denali','Alaska','Denali National Park','Mendenhall Glacier','Anchorage Museum']);
      const link = entry.getByRole('link',{name:/Google.*Denali National Park/});
      assert.equal(await link.count(),1);
      assert.equal(await link.getAttribute('target'),'_blank');
      assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
      assert.match(await link.getAttribute('title'),/Google.*Denali National Park/);
      await link.focus();
      assert.ok(await link.evaluate(el => {
        const style = getComputedStyle(el);
        return style.cursor === 'pointer' && style.textDecorationLine === 'underline' &&
          style.outlineStyle !== 'none' && style.animationName === 'none';
      }));
      const search = 'https://www.google.com/search?q=Denali%20National%20Park';
      assert.equal(await link.getAttribute('href'),search);
      await page.context().route(search, route => route.fulfill({body:'offline'}));
      for (const activate of [() => link.press('Enter'), () => link.tap()]) {
        const request = page.context().waitForEvent('request',{timeout:3000});
        const popup = page.waitForEvent('popup');
        await activate();
        assert.equal((await request).url(),search);
        await (await popup).close();
        assert.ok(await link.isVisible());
        assert.equal(await tabs.first().getAttribute('aria-selected'),'true');
      }
    }
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    if (s === states[0]) {
      const tagline = profile.locator("#state-tagline");
      const {x,y} = await tagline.boundingBox();
      await page.mouse.move(x-1,y+9);
      await page.mouse.down();
      await page.mouse.move(x+70,y+9,{steps:5});
      await page.mouse.up();
      const selected = await page.evaluate(() => getSelection().toString());
      assert.ok(selected.trim() && s.tagline.includes(selected));
      await page.keyboard.press("ControlOrMeta+c");
      await page.evaluate(() => document.body.appendChild(document.createElement("textarea")).focus());
      await page.keyboard.press("ControlOrMeta+v");
      const field = page.locator("textarea");
      assert.equal(await field.inputValue(), selected);
      await field.evaluate(el => el.remove());
      assert.equal(await page.locator("#map").evaluate(el => getComputedStyle(el).userSelect), "none");
    }
    const text = await profile.innerText();
    for (const value of [s.name,s.tagline,...s.cities.map(c => c.name),...s.attractions])
      assert.ok(text.includes(value), `${s.id} missing ${value}`);
    assert.deepEqual(await tabs.allInnerTexts(),['Attractions','Specialties','Transport','Landscapes','Natural resources','Universities']);
    const categories = [s.attractions,s.specialties,[s.transport],s.landscapes,s.resources,s.universities];
    for (const [i,items] of categories.entries()) {
      if (i) await tabs.nth(i-1).press('ArrowRight');
      assert.equal(await tabs.nth(i).getAttribute('aria-selected'),'true');
      assert.equal(await entry.getAttribute('aria-labelledby'), await tabs.nth(i).getAttribute('id'));
      const rendered = await checkLinks(entry,s.lookupTerms);
      assert.equal(rendered[0],s.name);
      rendered.forEach(term => seen.add(term));
      if (i === 4) {
        const resources = await entry.locator('li strong a').allTextContents();
        assert.deepEqual(resources,s.id === 'DC' ? ['Potomac River','Anacostia'] : []);
      }
      const description = await entry.innerText();
      if (s.id === 'AK') {
        const expected = [s.attractions,[],['Juneau','Anchorage','Fairbanks'],
          ['Inside Passage','Alaska Range'],['North Slope','Valdez'],
          ['University of Alaska Fairbanks','Arctic',"Troth Yeddha'",'University of Alaska Anchorage','Anchorage']];
        assert.deepEqual(await entry.locator('a').allTextContents(),['Alaska',...expected[i]]);
      }
      for (const value of items.flatMap(item => typeof item === 'string' ? [item] : [item.name,item.description]))
        assert.ok(description.includes(value), `${s.id} missing ${value}`);
      art.add(await entry.locator('svg').evaluate(svg => svg.outerHTML));
    }
    assert.deepEqual(seen,new Set(s.lookupTerms),s.id);
    await tabs.last().press('Home');
    const markers = page.locator('#markers [role=button]');
    assert.equal(await markers.count(),s.cities.length);
    for (const [i,city] of s.cities.entries()) {
      const marker = markers.nth(i);
      assert.equal(await marker.getAttribute('aria-label'),city.name + (city.capital ? ', capital' : ''));
      const pin = marker.locator('.pin');
      assert.ok(await pin.evaluate(el => {
        const {x,y,width,height} = el.getBoundingClientRect();
        return document.elementFromPoint(x+width/2,y+height/2)?.closest('[role=button]') === el.closest('[role=button]');
      }), `${city.name} marker obscured`);
      await marker.press('Enter');
      const cityLinks = await checkLinks(profile.locator('#city-card'),city.lookupTerms);
      assert.deepEqual(new Set(cityLinks),new Set(city.lookupTerms),city.name);
      const card = await profile.locator('#city-card').innerText();
      if (s.id === 'AK') {
        const travel = [[],['Tony Knowles Coastal Trail'],['Alaska Railroad']];
        assert.deepEqual(await profile.locator('#city-card a').allTextContents(),
          [city.name,...city.attractions,...travel[i]]);
      }
      for (const value of [city.name,...city.attractions,...city.specialties,city.transport])
        assert.ok(card.includes(value), `${s.id} missing ${value}`);
    }
  }
  assert.equal(art.size,306);
  await tabs.first().press('End');
  await visit(states[0]);
  assert.equal(await tabs.last().getAttribute('aria-selected'),'true');
  await page.setViewportSize({width:375,height:700});
  const twinCities = states.find(s => s.id === 'MN');
  await visit(twinCities);
  for (const [i,city] of twinCities.cities.entries()) {
    await page.locator('#markers .pin').nth(i).tap();
    assert.ok((await profile.locator('#city-card').innerText()).includes(city.name));
  }
  assert.ok((await profile.boundingBox()).y >= 350);
  assert.ok(await profile.evaluate(el => el.scrollWidth <= el.clientWidth));
  await tabs.first().tap();
  assert.equal(await tabs.first().getAttribute('aria-selected'),'true');
  await profile.locator('#city-list button').first().tap();
  assert.ok(await profile.locator('#city-card').isVisible());
  await profile.getByRole('button',{name:'Back to map'}).tap();
  assert.ok(await profile.isHidden());
  assert.equal(await page.locator('#markers [role=button]').count(),0);
});
