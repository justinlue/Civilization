const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

offline(async ({newPage,url,file}) => {
  const page = await newPage({hasTouch:true});
  await page.goto(url);
  assert.ok(require('node:fs').statSync(file).size < 4000000);
  assert.equal(await page.locator('path.state').count(),51);
  for (const region of ['West','South','Midwest','Northeast'])
    assert.ok(await page.locator('#legend').getByText(region,{exact:true}).isVisible());
  const state = id => page.locator('path.state[data-id='+id+']');
  const width = async () => (await state('CO').boundingBox()).width;
  const start = await width();
  await state('CO').dblclick({position:{x:24,y:24}});
  await page.waitForTimeout(600);
  assert.ok(await width()>start*1.7 && await width()<start*1.8);
  assert.ok(await page.locator('#profile').isHidden());
  assert.equal(await page.locator('#stamp-count').innerText(),'0 / 51');
  await page.keyboard.press('0');
  for (const [id,name] of [['CO','Colorado'],['AK','Alaska'],['HI','Hawaii'],['DC','Washington, D.C.']]) {
    const label = page.locator('#labels text[data-id='+id+']');
    await label.hover();
    assert.ok((await page.getByRole('tooltip').innerText()).includes(name));
    await label.click();
    await page.getByRole('heading',{name,exact:true}).waitFor();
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
});
