const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const offline = require('./offline.cjs');
const destinations = require('../data/destinations.json');
const map = require('../data/map.json');

const ROOT = path.resolve(__dirname, '..');
const EXPECTED_COUNTRIES = {
  France: 13,
  Netherlands: 12,
  Belgium: 11,
  Luxembourg: 1,
  'United Kingdom': 12,
  Ireland: 4,
  Monaco: 1,
};
const ALLOWED_URLS = new Set([
  'http://www.w3.org/2000/svg',
  'https://www.google.com/search?q=',
]);
const norm = text => text.replace(/\r\n/g, '\n');

function verifySourceParity(html) {
  let template = norm(readFileSync(path.join(ROOT, 'src/index.html'), 'utf8'));
  for (const part of ['profile', 'stamps', 'mascot', 'quiz']) {
    const token = `<!--${part}-->`;
    assert.ok(template.includes(token), `src/index.html missing ${token}`);
    const fragment = norm(readFileSync(path.join(ROOT, `src/${part}.html`), 'utf8'));
    template = template.replace(token, () => fragment);
  }
  const [beforeContent, restAfterContent] = template.split('<!--content-->');
  assert.notEqual(restAfterContent, undefined, 'src/index.html missing <!--content-->');
  const [between, afterGeom] = restAfterContent.split('/*geometry*/');
  assert.notEqual(afterGeom, undefined, 'src/index.html missing /*geometry*/');

  const disk = norm(html);
  assert.ok(
    disk.startsWith(beforeContent),
    'WesternEurope/index.html is out of sync with src/index.html before <!--content-->'
  );
  assert.ok(
    disk.endsWith(afterGeom),
    'WesternEurope/index.html is out of sync with src/index.html or src/*.html fragments'
  );
  const middle = disk.slice(beforeContent.length, disk.length - afterGeom.length);
  const sep = middle.indexOf(between);
  assert.notEqual(sep, -1, 'WesternEurope/index.html is out of sync between <!--content--> and /*geometry*/');

  const contentBlock = middle.slice(0, sep);
  const geomJson = middle.slice(sep + between.length);
  const prefix = '<script>const profiles=';
  const suffix = ';</script>';
  assert.ok(
    contentBlock.startsWith(prefix) && contentBlock.endsWith(suffix),
    'Embedded profiles script block is malformed in WesternEurope/index.html'
  );
  const profilesJson = contentBlock.slice(prefix.length, -suffix.length);
  assert.ok(!profilesJson.includes('<') && !geomJson.includes('<'), 'Embedded JSON must escape "<" as \\u003c');
  assert.deepEqual(JSON.parse(profilesJson), destinations, 'Embedded profiles differ from data/destinations.json');
  assert.deepEqual(JSON.parse(geomJson), map, 'Embedded geometry differs from data/map.json');
}

async function verify({ newPage, file, url }) {
  // Stories 1, 14, 41, 42. File budget, UTF-8 text, asset/URL hygiene, and source parity.
  const raw = readFileSync(file);
  assert.ok(raw.byteLength < 4000000, `WesternEurope/index.html exceeds 4,000,000-byte budget (${raw.byteLength})`);
  const html = raw.toString('utf8');
  assert.ok(!html.includes('\uFFFD'), 'WesternEurope/index.html contains invalid UTF-8 replacement characters');
  const asset = html.match(/<\s*(img|image|audio|video|iframe|link)\b|base64,|@import|url\(\s*(?!["']?#)/i);
  assert.equal(asset?.[0], undefined, `Unexpected external or embedded asset: ${asset?.[0]}`);
  const urls = [...new Set(html.match(/https?:\/\/[^\s"'<>)]+/gi) || [])];
  const unexpectedUrls = urls.filter(u => !ALLOWED_URLS.has(u));
  assert.deepEqual(unexpectedUrls, [], `Unexpected external URLs in WesternEurope/index.html: ${unexpectedUrls.join(', ')}`);
  verifySourceParity(html);

  const page = await newPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  await page.goto(url);
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  assert.equal(await page.locator('[src],[href]').count(), 0);
  assert.deepEqual(await page.evaluate(() => profiles), destinations);

  // Stories 2–4, 9, 11, 14. Check all 54 Destinations, Country counts, 7-colour legend,
  // Monaco Inset, true positions for Corsica & Shetland, and polygon coordinates.
  const ids = Object.keys(map).sort();
  assert.equal(ids.length, 54, `Expected 54 Destinations, got ${ids.length}`);
  assert.deepEqual(Object.keys(destinations).sort(), ids);

  const countryCounts = {};
  for (const id of ids) {
    countryCounts[destinations[id].country] = (countryCounts[destinations[id].country] || 0) + 1;
  }
  assert.deepEqual(countryCounts, EXPECTED_COUNTRIES);

  const legend = await page.locator('#legend span').evaluateAll(items => Object.fromEntries(
    items.map(el => [el.textContent, getComputedStyle(el.querySelector('i')).backgroundColor])
  ));
  assert.equal(Object.keys(legend).length, 7, 'Expected 7 Countries in legend');
  assert.equal(new Set(Object.values(legend)).size, 7, 'Expected 7 distinct Country colours');
  assert.deepEqual(
    (await page.locator('#labels text').evaluateAll(els => els.map(el => el.dataset.id))).sort(),
    ids
  );

  // Monaco Inset framed and linked to true position; Corsica & Shetland remain on Main map.
  const frames = await page.locator('#frames rect').all();
  assert.equal(frames.length, 1, 'Expected exactly 1 Inset frame (Monaco)');
  assert.ok((await page.locator('#frames line').count()) >= 1, 'Expected Monaco Inset leader line');
  const frameBox = await frames[0].boundingBox();
  const mcBox = await page.locator('path.state[data-id="MC"]').boundingBox();
  assert.ok(
    mcBox.x >= frameBox.x && mcBox.y >= frameBox.y &&
    mcBox.x + mcBox.width <= frameBox.x + frameBox.width &&
    mcBox.y + mcBox.height <= frameBox.y + frameBox.height,
    'MC lies outside its Inset frame'
  );

  for (const id of ids) {
    const dest = page.locator(`path.state[data-id="${id}"]`);
    assert.equal(await dest.getAttribute('aria-label'), destinations[id].name);
    assert.equal(map[id].name, destinations[id].name);
    assert.equal(map[id].country, destinations[id].country);
    assert.equal(await dest.evaluate(el => getComputedStyle(el).fill), legend[map[id].country], id);
    const matches = await dest.evaluate((el, { id: code, rings }) => {
      const points = el.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
      let i = 0;
      for (const ring of rings) {
        for (const [lon, lat] of ring) {
          const [x, y] = tour.project(code, lat, lon);
          if (Math.abs(points[i++] - x) > 0.0051 || Math.abs(points[i++] - y) > 0.0051) return false;
        }
      }
      return i === points.length;
    }, { id, rings: map[id].rings });
    assert.ok(matches, `${id} outline differs from data/map.json`);
  }

  // Stories 5, 8, 12–13, 27, 31. Hover, select, Stamp animation, 3D relief/landmark,
  // Tilly sparkles, and 3D tabletop perspective view with motion enabled.
  const bre = page.locator('path.state[data-id="FR-BRE"]');
  const style = () => bre.evaluate(el => {
    const { strokeWidth, fill } = getComputedStyle(el);
    return { edge: parseFloat(strokeWidth), fill };
  });
  const initial = await style();
  const label = page.locator('#labels text[data-id="FR-BRE"]');
  await label.hover();
  assert.ok((await style()).edge > initial.edge);
  assert.match(await page.getByRole('tooltip').innerText(), /Brittany.*Rennes.*Unvisited/s);

  await page.evaluate(() => {
    const toast = document.getElementById('stamp-toast');
    window.stampAnimated = new Promise(resolve =>
      toast.addEventListener('animationstart', () => resolve(true), { once: true })
    );
  });
  await label.click();
  await page.getByText('Brittany stamped!', { exact: true }).waitFor();
  assert.ok(await page.evaluate(() => Promise.race([
    window.stampAnimated,
    new Promise(resolve => setTimeout(() => resolve(false), 1500)),
  ])));
  assert.notEqual((await style()).fill, initial.fill);
  assert.ok((await page.locator('#relief-3d path').count()) >= 6, 'Selected Destination must render 3D extruded relief');
  assert.equal(await page.locator('#landmark-3d .lm-stage').count(), 1, 'Selected Destination must render 3D landmark diorama');
  assert.ok(await page.locator('#mascot').evaluate(el =>
    getComputedStyle(el, '::before').backgroundImage.includes('gradient') &&
    getComputedStyle(el, '::after').content.includes('✦')
  ));

  const tilt = page.getByRole('button', { name: 'Toggle 3D view' });
  await tilt.click();
  assert.equal(await tilt.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => document.body.classList.contains('view-3d')), true);
  await tilt.click();
  assert.equal(await tilt.getAttribute('aria-pressed'), 'false');

  // Stories 18–20. Every Destination's city markers match their projected geographic anchors,
  // and each Capital (42) or Main city (12) is styled distinctly from other Popular cities.
  // Worked canvas coordinates for Paris (Main map Capital), Dublin (Main map Main city), and
  // Monaco (Inset views.MC Capital) using Mercator northing log(tan(pi/4 + lat/2)) * 180 / pi.
  const leadAnchors = {
    'FR-IDF': [638.456, 1045.821],
    'IE-L': [216.990, 698.891],
    MC: [974.550, 1258.089],
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let capitalDestinations = 0;
  let mainCityDestinations = 0;
  for (const id of ids) {
    await page.locator(`path.state[data-id="${id}"]`).press('Enter');
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
    const pins = await page.locator('#markers [role=button]').evaluateAll((markers, { id: code, cities, anchor }) =>
      markers.map((el, i) => {
        const { lat, lon, capital, mainCity } = cities[i];
        const [x, y] = (capital || mainCity) && anchor ? anchor : tour.project(code, lat, lon);
        const point = new DOMPoint().matrixTransform(el.getCTM());
        const target = new DOMPoint(x, y).matrixTransform(el.parentNode.getCTM());
        return {
          error: Math.hypot(point.x - target.x, point.y - target.y),
          fill: getComputedStyle(el.querySelector('.pin')).fill,
        };
      }), { ...destinations[id], anchor: leadAnchors[id] });
    const { cities } = destinations[id];
    assert.equal(pins.length, cities.length, `${id}: marker count mismatch`);
    const lead = cities.findIndex(c => c.capital || c.mainCity);
    assert.notEqual(lead, -1, `${id}: missing Capital or Main city`);
    if (cities[lead].capital) capitalDestinations++;
    if (cities[lead].mainCity) mainCityDestinations++;
    pins.forEach(({ error, fill }, i) => {
      assert.ok(error < 0.1, `${id} misplaced ${cities[i].name} (error=${error.toFixed(3)})`);
      if (i !== lead) assert.notEqual(fill, pins[lead].fill, `${id}: lead city pin must be distinct`);
    });
  }
  assert.equal(capitalDestinations, 42, 'Expected 42 Capital Destinations');
  assert.equal(mainCityDestinations, 12, 'Expected 12 Main-city Destinations');

  await page.locator('#markers .pin').first().click();
  assert.ok((await page.locator('#city-card').innerText()).includes(destinations[ids.at(-1)].cities[0].name));
}

async function main() {
  console.log('File, source parity, polygons, pins & interactions · stories 1–5, 8–9, 11–14, 18–20, 27, 31, 41–42');
  await offline(verify);
  for (const [suite, stories] of [
    ['map', '1–13, 22, 40–42'],
    ['profile', '14–26, 37–39'],
    ['stamps', '27–30, 40'],
    ['mascot', '27, 30–32, 40–41'],
    ['quiz', '31–35'],
    ['a11y-touch', '6–7, 9–10, 21, 25–26, 36–40'],
  ]) {
    console.log(`${suite} · stories ${stories}`);
    execFileSync(process.execPath, [path.join(__dirname, suite + '.cjs')], { stdio: 'inherit' });
  }
  console.log('Western Europe offline verification passed · 42 stories');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
