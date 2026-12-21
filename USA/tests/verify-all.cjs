const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const offline = require('./offline.cjs');
const states = require('../data/states.json');
const map = require('../data/map.json');

async function verify({newPage,file,url}) {
  // Stories 1, 2, 19, 20, 36, 37. Compare the shipped file with the checked-in inputs.
  const html = readFileSync(file,'utf8');
  assert.ok(Buffer.byteLength(html) < 4000000,'USA/index.html exceeds the budget');
  const asset = html.match(/<\s*(img|image|audio|video|iframe|link)\b|base64,|@import|url\(\s*(?!["']?#)/i);
  assert.equal(asset?.[0],undefined,'Unexpected external or embedded asset');
  const page = await newPage({reducedMotion:'no-preference'});
  await page.goto(url);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.equal(await page.locator('[src],[href]').count(),0);
  assert.deepEqual(await page.evaluate(() => profiles),states);
  const ids = Object.keys(map).sort();
  assert.equal(ids.length,51);
  assert.deepEqual(Object.keys(states).sort(),ids);

  // Stories 2–5, 21. Check the displayed polygons against source coordinates.
  const legend = await page.locator('#legend span').evaluateAll(items => Object.fromEntries(
    items.map(el => [el.textContent,getComputedStyle(el.querySelector('i')).backgroundColor])));
  assert.equal(new Set(Object.values(legend)).size,4);
  assert.deepEqual((await page.locator('#labels text').allTextContents()).sort(),ids);
  const frames = await page.locator('#frames rect').all();
  assert.equal(frames.length,2);
  for (const [index,id] of ['AK','HI'].entries()) {
    const frame = await frames[index].boundingBox();
    const shape = await page.locator(`path.state[data-id=${id}]`).boundingBox();
    assert.ok(shape.x >= frame.x && shape.y >= frame.y &&
      shape.x+shape.width <= frame.x+frame.width &&
      shape.y+shape.height <= frame.y+frame.height,`${id} lies outside its inset`);
  }
  for (const id of ids) {
    const state = page.locator(`path.state[data-id=${id}]`);
    assert.equal(await state.getAttribute('aria-label'),states[id].name);
    assert.equal(map[id].name,states[id].name);
    assert.equal(map[id].region,states[id].region);
    assert.equal(await state.evaluate(el => getComputedStyle(el).fill),legend[map[id].region],id);
    const matches = await state.evaluate((el,{id,rings}) => {
      const points = el.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
      let i = 0;
      for (const ring of rings) for (const [lon,lat] of ring) {
        const [x,y] = tour.project(id,lat,lon);
        if (Math.abs(points[i++]-x) > .0051 || Math.abs(points[i++]-y) > .0051) return false;
      }
      return i === points.length;
    },{id,rings:map[id].rings});
    assert.ok(matches,`${id} outline differs from data/map.json`);
  }

  // Stories 6, 7, 12, 13, 27, 29. Cross from map to profile with motion enabled.
  const co = page.locator('path.state[data-id=CO]');
  const style = () => co.evaluate(el => {
    const {strokeWidth,fill} = getComputedStyle(el);
    return {edge:parseFloat(strokeWidth),fill};
  });
  const initial = await style();
  const label = page.locator('#labels text[data-id=CO]');
  await label.hover();
  assert.ok((await style()).edge > initial.edge);
  assert.match(await page.getByRole('tooltip').innerText(),/Colorado.*Denver.*Unvisited/s);
  // Observe even a short animation when the browser is under load.
  await page.evaluate(() => {
    const toast = document.getElementById('stamp-toast');
    window.stampAnimated = new Promise(resolve =>
      toast.addEventListener('animationstart',() => resolve(true),{once:true}));
  });
  await label.click();
  const toast = page.getByText('Colorado stamped!',{exact:true});
  await toast.waitFor();
  assert.ok(await page.evaluate(() => Promise.race([window.stampAnimated,
    new Promise(resolve => setTimeout(() => resolve(false),1500))])));
  assert.notEqual((await style()).fill,initial.fill);
  assert.ok(await page.locator('#relief-3d path').count() >= 5, 'Selected state must render 3D extruded relief');
  assert.equal(await page.locator('#landmark-3d .lm-stage').count(), 1, 'Selected state must render 3D scenic landmark diorama');
  assert.ok(await page.locator('#mascot').evaluate(el =>
    getComputedStyle(el,'::before').backgroundImage.includes('gradient') &&
    getComputedStyle(el,'::after').content.includes('✦')));

  // Stories 14, 15, 18. Offset pins may move, but their geographic anchors must stay put.
  // Worked canvas coordinates for Denver, Juneau and Honolulu, using
  // Mercator northing log(tan(pi/4 + latitude/2)) with latitude in radians.
  // These also catch a shared projection error in both outlines and pins.
  const capitalAnchors = {
    CO:[343.814,236.471],
    AK:[159.150,510.805],
    HI:[253.223,491.583]
  };
  await page.emulateMedia({reducedMotion:'reduce'});
  for (const id of ids) {
    await page.locator(`path.state[data-id=${id}]`).press('Enter');
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    const pins = await page.locator('#markers [role=button]').evaluateAll((markers,{id,cities,anchor}) =>
      markers.map((el,i) => {
        const {lat,lon,capital} = cities[i];
        const [x,y] = capital && anchor ? anchor : tour.project(id,lat,lon);
        const point = new DOMPoint().matrixTransform(el.getCTM());
        const target = new DOMPoint(x,y).matrixTransform(el.parentNode.getCTM());
        return {error:Math.hypot(point.x-target.x,point.y-target.y),
          fill:getComputedStyle(el.querySelector('.pin')).fill};
      }),{...states[id],anchor:capitalAnchors[id]});
    const cities = states[id].cities;
    assert.equal(pins.length,cities.length);
    const capital = cities.findIndex(c => c.capital);
    pins.forEach(({error,fill},i) => {
      assert.ok(error < .1,`${id} misplaced ${cities[i].name}`);
      if (i !== capital) assert.notEqual(fill,pins[capital].fill,id);
    });
  }
  await page.locator('#markers .pin').first().click();
  assert.ok((await page.locator('#city-card').innerText()).includes(states[ids.at(-1)].cities[0].name));
}

// Reuse the same journeys during development and release checks. Each child
// owns fresh offline Chrome contexts and must finish successfully.
async function main() {
  console.log('File, parity and interactions · stories 1–7, 12–15, 18–21, 27, 29, 36–37');
  await offline(verify);
  for (const [suite,stories] of [
    ['map','1–13, 21–22'],
    ['profile','14–20, 35, 38–41'],
    ['stamps','23–26'],
    ['mascot','27–30, 42'],
    ['quiz','28, 31–33'],
    ['a11y-touch','11, 34–35, 41–42']
  ]) {
    console.log(`${suite} · stories ${stories}`);
    execFileSync(process.execPath,[path.join(__dirname,suite+'.cjs')],{stdio:'inherit'});
  }
  console.log('USA offline verification passed · 42 stories');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
