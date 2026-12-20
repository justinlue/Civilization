const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

(async () => {
  const file = path.resolve(__dirname,'../index.html');
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true, reducedMotion:'reduce', hasTouch:true});
    const issues = [];
    page.setDefaultTimeout(2000);
    page.on('pageerror', e => issues.push(e.message));
    page.on('request', r => { if (!r.url().startsWith('file:')) issues.push(r.url()); });
    await page.goto(pathToFileURL(file).href);
    assert.ok(require('node:fs').statSync(file).size < 4000000);
    assert.equal(await page.locator('path.state').count(),51);
    for (const region of ['West','South','Midwest','Northeast'])
      assert.ok(await page.locator('#legend').getByText(region,{exact:true}).isVisible());
    const state = id => page.locator('path.state[data-id='+id+']');
    const width = async () => (await state('CO').boundingBox()).width;
    const start = await width();
    for (const [id,name] of [['CO','Colorado'],['AK','Alaska'],['HI','Hawaii'],['DC','Washington, D.C.']]) {
      const label = page.locator('#labels text[data-id='+id+']');
      await label.hover();
      assert.ok((await page.getByRole('tooltip').innerText()).includes(name));
      await label.click();
      assert.equal(await state(id).getAttribute('aria-pressed'),'true');
      assert.ok(await width()>start);
      await page.getByRole('button',{name:'Reset view'}).click();
      assert.equal(await width(),start);
    }
    await page.getByRole('button',{name:'Zoom in'}).click();
    assert.ok(await width()>start);
    await page.getByRole('button',{name:'Zoom out'}).click();
    assert.ok(Math.abs(await width()-start)<.1);
    await page.mouse.move(690,390);
    await page.mouse.wheel(0,-250);
    await page.waitForTimeout(120);
    assert.ok(await width()>start);
    const before = await state('CO').boundingBox();
    await page.mouse.down();
    await page.mouse.move(735,410,{steps:5});
    await page.mouse.up();
    assert.ok(Math.abs((await state('CO').boundingBox()).x-before.x-45)<1);
    await page.mouse.dblclick(80,155);
    assert.ok(await width()>before.width);
    const previous = await width();
    const touch = await page.context().newCDPSession(page);
    const pinch = (type,delta) => touch.send('Input.dispatchTouchEvent',{type,touchPoints:
      type==='touchEnd' ? [] : [{x:500-delta,y:295,id:1},{x:500+delta,y:295,id:2}]});
    await pinch('touchStart',40);
    await pinch('touchMove',90);
    await pinch('touchEnd',0);
    assert.ok(await width()>previous*1.5);
    assert.deepEqual(issues,[]);
  } finally {
    await browser.close();
  }
})();
