const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, reducedMotion:'reduce'});
    const issues = [];
    page.setDefaultTimeout(2000);
    page.on('pageerror', e => issues.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:')) issues.push(r.url()); });
    await page.addInitScript(() => {
      window.awards = [];
      window.finishes = 0;
      window.addEventListener('tour:stamp', e => awards.push(e.detail));
      window.addEventListener('tour:complete', () => finishes++);
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const progress = n => page.locator('#hud').getByText(n+' / 51',{exact:true}).isVisible();
    assert.ok(await progress(0));
    const colorado = page.locator('#labels text[data-id=CO]');
    await colorado.click();
    await page.getByRole('button',{name:'Reset view'}).click();
    await colorado.hover();
    assert.match(await page.getByRole('tooltip').innerText(),/Stamped/);
    await colorado.click();
    assert.ok(await progress(1));
    assert.deepEqual(await page.evaluate(() => awards),[{id:'CO',name:'Colorado'}]);
    await page.reload();
    assert.ok(await progress(1));
    await colorado.click();
    assert.deepEqual(await page.evaluate(() => awards),[]);
    const reset = page.getByRole('button',{name:'Reset stamps'});
    for (const confirm of [false,true]) {
      page.once('dialog', dialog => confirm ? dialog.accept() : dialog.dismiss());
      await reset.click();
      await page.reload();
      assert.ok(await progress(confirm ? 0 : 1));
    }
    const certificate = page.getByRole('dialog',{name:/certificate/i});
    await page.evaluate(() => document.querySelectorAll('path.state').forEach(path => {
      if (path.dataset.id !== 'DC') tour.select(path.dataset.id);
    }));
    assert.ok(await progress(50));
    assert.ok(!(await certificate.isVisible()));
    await page.evaluate(() => tour.select('DC'));
    assert.ok(await progress(51));
    assert.ok(await certificate.isVisible());
    await page.keyboard.press('Escape');
    await page.evaluate(() => tour.select('DC'));
    assert.ok(!(await certificate.isVisible()));
    assert.equal(await page.evaluate(() => finishes),1);
    await page.reload();
    assert.ok(await progress(51));
    await page.getByRole('button',{name:'View certificate'}).click();
    await certificate.getByRole('button',{name:'Back to map'}).click();
    assert.ok(!(await certificate.isVisible()));
    const fresh = await browser.newPage({offline:true});
    fresh.on('pageerror', e => issues.push(e.message));
    fresh.on('request', r => { if (!r.url().startsWith('file:')) issues.push(r.url()); });
    await fresh.addInitScript(() => Object.defineProperty(window,'localStorage',{
      get() { throw new Error('Storage disabled'); }
    }));
    await fresh.goto(page.url());
    await fresh.locator('#labels text[data-id=HI]').click();
    assert.ok(await fresh.getByText('Hawaii stamped!',{exact:true}).isVisible());
    assert.ok(await fresh.getByText('1 / 51',{exact:true}).isVisible());
    assert.deepEqual(issues,[]);
  } finally {
    await browser.close();
  }
})();
