const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, reducedMotion:'reduce', hasTouch:true});
    page.setDefaultTimeout(1800);
    const issues = [];
    page.on('pageerror', e => issues.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:')) issues.push(r.url()); });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const states = await page.evaluate(() => Object.values(profiles));
    assert.equal(states.length,51);
    const profile = page.locator('#profile');
    const visit = s => page.locator(`.state[data-id="${s.id}"]`).press('Enter');
    const art = new Set();
    const tabs = profile.getByRole('tablist').getByRole('tab');
    const entry = profile.getByRole('tabpanel');
    for (const s of states) {
      await visit(s);
      if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
      const text = await profile.innerText();
      for (const value of [s.name,s.tagline,...s.cities.map(c => c.name),...s.attractions])
        assert.ok(text.includes(value), `${s.id} missing ${value}`);
      assert.deepEqual(await tabs.allInnerTexts(),['Attractions','Specialties','Transport','Landscapes','Natural resources']);
      const categories = [s.attractions,s.specialties,[s.transport],s.landscapes,s.resources];
      for (const [i,items] of categories.entries()) {
        if (i) await tabs.nth(i-1).press('ArrowRight');
        assert.equal(await tabs.nth(i).getAttribute('aria-selected'),'true');
        assert.equal(await entry.getAttribute('aria-labelledby'), await tabs.nth(i).getAttribute('id'));
        const description = await entry.innerText();
        for (const value of items.flatMap(item => typeof item === 'string' ? [item] : [item.name,item.description]))
          assert.ok(description.includes(value), `${s.id} missing ${value}`);
        art.add(await entry.locator('svg').evaluate(svg => svg.outerHTML));
      }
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
        const card = await profile.locator('#city-card').innerText();
        for (const value of [city.name,...city.attractions,...city.specialties,city.transport])
          assert.ok(card.includes(value), `${s.id} missing ${value}`);
      }
    }
    assert.equal(art.size,255);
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
    assert.deepEqual(issues,[]);
  } finally {
    await browser.close();
  }
})();
