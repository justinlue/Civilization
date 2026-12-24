const assert = require('node:assert/strict');
const fs = require('node:fs');
const offline = require('./offline.cjs');

const COUNTRIES = [
  'France',
  'Netherlands',
  'Belgium',
  'Luxembourg',
  'United Kingdom',
  'Ireland',
  'Monaco',
];

async function checkVisibleLabelsDoNotOverlap(page, stage) {
  const boxes = await page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#labels text')) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      out.push({ id: el.dataset.id, text: el.textContent, x: r.x, y: r.y, w: r.width, h: r.height });
    }
    return out;
  });
  assert.ok(boxes.length > 0, `${stage}: expected visible labels`);
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const pad = 1;
      const hit =
        a.x + pad < b.x + b.w - pad &&
        a.x + a.w - pad > b.x + pad &&
        a.y + pad < b.y + b.h - pad &&
        a.y + a.h - pad > b.y + pad;
      if (hit) overlaps.push(`${a.id}(${a.text}) <-> ${b.id}(${b.text})`);
    }
  }
  assert.deepEqual(overlaps, [], `${stage}: overlapping labels: ${overlaps.join(', ')}`);
  return boxes.length;
}

offline(async ({ newPage, url, file }) => {
  assert.ok(fs.existsSync(file), `Missing built file: ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(Buffer.byteLength(html) < 4000000, 'Bundle exceeds 4 MB');
  assert.ok(!/<\s*(img|image|audio|video|iframe|link)\b|base64,|@import|url\(\s*(?!["']?#)/i.test(html),
    'Bundle must contain no external or raster assets');

  const page = await newPage({ hasTouch: true, viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    window.__events = [];
    for (const type of ['hover', 'select', 'restore', 'reset', 'zoom', 'focus-cities']) {
      window.addEventListener('tour:' + type, e => window.__events.push({ type, detail: e.detail }));
    }
  });
  await page.goto(url);

  // 1. 54 Destinations, 7 Countries in legend with distinct colours, zero external links on initial load
  assert.equal(await page.locator('[src],[href]').count(), 0);
  assert.equal(await page.locator('path.state').count(), 54);
  for (const country of COUNTRIES) {
    assert.ok(await page.locator('#legend').getByText(country, { exact: true }).isVisible(), `Legend missing ${country}`);
  }
  const countryFills = await page.evaluate(() => {
    const m = {};
    for (const p of document.querySelectorAll('path.state')) {
      m[p.dataset.country] = p.getAttribute('fill');
    }
    return m;
  });
  assert.equal(new Set(Object.values(countryFills)).size, 7, 'Expected 7 distinct Country colours');

  // 2. Monaco Inset linked by leader line + Corsica & Shetland on Main map
  assert.equal(await page.locator('#frames rect').count(), 1, 'Expected Monaco Inset frame');
  assert.ok(await page.locator('#frames line').count() >= 1, 'Expected Monaco Inset leader line');
  const mcBox = await page.locator('path.state[data-id="MC"]').boundingBox();
  const insetBox = await page.locator('#frames rect').boundingBox();
  assert.ok(mcBox.width >= 12 && mcBox.height >= 10, `Monaco Inset too small: ${JSON.stringify(mcBox)}`);
  assert.ok(
    mcBox.x >= insetBox.x && mcBox.x + mcBox.width <= insetBox.x + insetBox.width &&
    mcBox.y >= insetBox.y && mcBox.y + mcBox.height <= insetBox.y + insetBox.height,
    'Monaco path must sit inside its Inset frame'
  );
  // Corsica must sit south-east of Provence-Alpes-Côte d'Azur on Main map
  const pacaBox = await page.locator('path.state[data-id="FR-PAC"]').boundingBox();
  const corBox = await page.locator('path.state[data-id="FR-COR"]').boundingBox();
  assert.ok(corBox.x > pacaBox.x && corBox.y > pacaBox.y, 'Corsica should sit SE of Provence on Main map');
  // Brussels has an offset label + leader line
  assert.ok(await page.locator('#labels line[data-id="BE-BRU"]').count() === 1, 'Brussels leader line missing');

  // 3. Zoom-thresholded non-overlapping short labels across zoom levels
  const countAt1 = await checkVisibleLabelsDoNotOverlap(page, 'zoom 1x');
  assert.ok(countAt1 >= 15 && countAt1 < 54, `Expected curated subset at 1x, got ${countAt1}`);

  const dest = id => page.locator(`path.state[data-id="${id}"]`);
  const widthOf = async id => (await dest(id).boundingBox()).width;
  const startWidth = await widthOf('FR-NAQ');

  // Zoom in ~2.2x via controls -> more labels appear, still zero overlaps
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const countAtMid = await checkVisibleLabelsDoNotOverlap(page, 'zoom mid');
  assert.ok(countAtMid > countAt1, `Expected more labels at mid zoom (${countAtMid} vs ${countAt1})`);

  // Zoom in further (~5x) -> even more labels appear, still zero overlaps;
  // both Limburgs and Belgian Luxembourg carry Country-qualified map labels.
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const countAtClose = await checkVisibleLabelsDoNotOverlap(page, 'zoom close');
  assert.ok(countAtClose >= countAtMid, `Expected >= labels at close zoom (${countAtClose} vs ${countAtMid})`);
  for (const [id, expectedLabel] of [
    ['NL-LI', 'Limburg (NL)'],
    ['BE-VLI', 'Limburg (BE)'],
    ['BE-WLX', 'Lux. (BE)'],
  ]) {
    const label = page.locator(`#labels text[data-id="${id}"]`);
    assert.equal(await label.textContent(), expectedLabel, `${id}: expected Country-qualified map label`);
    assert.ok(await label.isVisible(), `${id}: expected label visible at close zoom`);
  }

  // Reset back to 1x
  await page.getByRole('button', { name: 'Reset view' }).click();
  assert.ok(Math.abs((await widthOf('FR-NAQ')) - startWidth) < 0.2, 'Reset view did not restore initial scale');

  // 4. Double-click zooms (~1.75x) WITHOUT selecting on Main map
  const naqBox = await dest('FR-NAQ').boundingBox();
  await page.mouse.dblclick(naqBox.x + naqBox.width / 2, naqBox.y + naqBox.height / 2);
  await page.waitForTimeout(450);
  const afterDbl = await widthOf('FR-NAQ');
  assert.ok(afterDbl > startWidth * 1.65 && afterDbl < startWidth * 1.85,
    `Expected ~1.75x zoom on dblclick, got ${(afterDbl / startWidth).toFixed(2)}x`);
  assert.equal(await dest('FR-NAQ').getAttribute('aria-pressed'), 'false', 'dblclick must not select');

  // Double-click also works on Monaco Inset
  const mcBeforeDbl = await widthOf('MC');
  const mcCurr = await dest('MC').boundingBox();
  await page.mouse.dblclick(mcCurr.x + mcCurr.width / 2, mcCurr.y + mcCurr.height / 2);
  await page.waitForTimeout(450);
  assert.ok((await widthOf('MC')) > mcBeforeDbl * 1.65, 'dblclick on Monaco Inset should zoom');
  assert.equal(await dest('MC').getAttribute('aria-pressed'), 'false', 'dblclick on Inset must not select');

  // Keyboard '0' resets
  await page.keyboard.press('0');
  assert.ok(Math.abs((await widthOf('FR-NAQ')) - startWidth) < 0.2, 'Key 0 should reset view');

  // 5. Hover tooltip & select + fly-to + reset on Main map, Main-city Destination, Brussels label, and Monaco Inset
  for (const [id, name, city, useLabel] of [
    ['FR-BRE', 'Brittany', 'Rennes', true],
    ['IE-M', 'Munster', 'Cork', true],
    ['BE-BRU', 'Brussels', 'Brussels', true],
    ['MC', 'Monaco', 'Monaco', false],
  ]) {
    const target = useLabel ? page.locator(`#labels text[data-id="${id}"]`) : dest(id);
    await target.hover();
    const tipText = await page.getByRole('tooltip').innerText();
    assert.ok(tipText.includes(name), `${id}: tooltip missing name (${tipText})`);
    assert.ok(tipText.includes(city), `${id}: tooltip missing city ${city} (${tipText})`);
    assert.ok(tipText.includes('Unvisited'), `${id}: tooltip missing Stamp status (${tipText})`);
    await target.click();
    await page.waitForTimeout(450);
    assert.equal(await dest(id).getAttribute('aria-pressed'), 'true', `${id}: should be selected`);
    assert.ok((await widthOf(id)) > (id === 'MC' ? mcBox.width : 0), `${id}: fly-to should zoom in`);
    const stored = await page.evaluate(() => localStorage.getItem('western-europe-tour.selected'));
    assert.equal(stored, id, `${id}: should persist under western-europe-tour.selected`);
    await page.getByRole('button', { name: 'Reset view' }).click();
    assert.equal(await dest(id).getAttribute('aria-pressed'), 'false', `${id}: reset should clear selection`);
    assert.ok(Math.abs((await widthOf('FR-NAQ')) - startWidth) < 0.2, `${id}: reset should restore framing`);
  }

  // 5b. Brussels leader line is hoverable & selectable; small Destinations and their
  // adjacent neighbours are cleanly selectable at 1x zoom without precise aiming.
  const bruLineBox = await page.locator('#labels line[data-id="BE-BRU"]').boundingBox();
  const bruMidX = bruLineBox.x + bruLineBox.width / 2;
  const bruMidY = bruLineBox.y + bruLineBox.height / 2;
  await page.mouse.move(bruMidX, bruMidY);
  assert.ok((await page.getByRole('tooltip').innerText()).includes('Brussels'),
    'Hovering Brussels leader line must show Brussels tooltip');
  await page.mouse.click(bruMidX, bruMidY);
  await page.waitForTimeout(450);
  assert.equal(await dest('BE-BRU').getAttribute('aria-pressed'), 'true',
    'Clicking Brussels leader line must select BE-BRU');
  await page.getByRole('button', { name: 'Reset view' }).click();

  async function clickDestinationAnchorAt1x(id) {
    const pt = await page.evaluate(targetId => {
      const label = document.querySelector(`#labels text[data-id="${targetId}"]`);
      const pad = document.querySelector(`#hit-targets circle[data-id="${targetId}"]`);
      const path = document.querySelector(`path.state[data-id="${targetId}"]`);
      const el = pad || path;
      const r = el.getBoundingClientRect();
      // For larger polygons whose bbox centre may lie outside (or over an enclave),
      // use the projected labelAnchor stored in #labels text x/y.
      if (!pad && label) {
        const pan = document.getElementById('pan');
        const svg = document.getElementById('map');
        const ptSvg = svg.createSVGPoint();
        ptSvg.x = parseFloat(label.getAttribute('x'));
        ptSvg.y = parseFloat(label.getAttribute('y'));
        const screen = ptSvg.matrixTransform(pan.getScreenCTM());
        return { x: screen.x, y: screen.y };
      }
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, id);
    await page.mouse.move(pt.x, pt.y);
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(450);
    assert.equal(await dest(id).getAttribute('aria-pressed'), 'true',
      `${id}: clicking at 1x zoom (${pt.x.toFixed(1)}, ${pt.y.toFixed(1)}) must select ${id}`);
    await page.getByRole('button', { name: 'Reset view' }).click();
  }

  for (const id of ['GB-LND', 'BE-WBR', 'NL-UT', 'LU', 'BE-BRU', 'MC']) {
    await clickDestinationAnchorAt1x(id);
  }
  for (const neighbour of ['BE-VBR', 'BE-VOV', 'GB-SEE', 'NL-NH', 'NL-ZH']) {
    await clickDestinationAnchorAt1x(neighbour);
  }

  // 6. Reload persistence restores via tour:restore (not tour:select)
  await page.locator('#labels text[data-id="BE-BRU"]').click();
  await page.waitForTimeout(450);
  await page.reload();
  assert.equal(await dest('BE-BRU').getAttribute('aria-pressed'), 'true', 'Reload should restore selection');
  const reloadEvents = await page.evaluate(() => window.__events);
  assert.ok(reloadEvents.some(e => e.type === 'restore' && e.detail.id === 'BE-BRU'), 'Reload must emit tour:restore');
  assert.ok(!reloadEvents.some(e => e.type === 'select'), 'Reload must NOT emit tour:select');
  await page.keyboard.press('Escape');
  assert.equal(await dest('BE-BRU').getAttribute('aria-pressed'), 'false', 'Escape should reset selection');

  // 7. Keyboard selection emits tour:focus-cities
  await dest('LU').focus();
  await page.keyboard.press('Enter');
  assert.equal(await dest('LU').getAttribute('aria-pressed'), 'true', 'Enter should select focused Destination');
  const kbdEvents = await page.evaluate(() => window.__events);
  assert.ok(kbdEvents.some(e => e.type === 'focus-cities' && e.detail.id === 'LU'), 'Enter must emit tour:focus-cities');
  await page.keyboard.press('0');

  // 8. Zoom controls (+ / -), wheel zoom, drag pan, and touch pinch
  await page.getByRole('button', { name: 'Zoom in' }).click();
  assert.ok((await widthOf('FR-NAQ')) > startWidth * 1.3);
  await page.getByRole('button', { name: 'Zoom out' }).click();
  assert.ok(Math.abs((await widthOf('FR-NAQ')) - startWidth) < 0.2);

  const dragTarget = await dest('FR-NAQ').boundingBox();
  const cx = dragTarget.x + dragTarget.width / 2;
  const cy = dragTarget.y + dragTarget.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.wheel(0, -250);
  await page.waitForTimeout(120);
  assert.ok((await widthOf('FR-NAQ')) > startWidth, 'Wheel up should zoom in');

  const beforePan = await dest('FR-NAQ').boundingBox();
  await page.mouse.down();
  await page.mouse.move(cx + 50, cy + 25, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterPan = await dest('FR-NAQ').boundingBox();
  assert.ok(Math.abs(afterPan.x - beforePan.x - 50) < 2, 'Drag pan x mismatch');
  assert.ok(Math.abs(afterPan.y - beforePan.y - 25) < 2, 'Drag pan y mismatch');
  assert.equal(await dest('FR-NAQ').getAttribute('aria-pressed'), 'false', 'Drag must not select');

  const beforePinch = await widthOf('FR-NAQ');
  const cdp = await page.context().newCDPSession(page);
  const pinch = (type, delta) => cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [
      { x: 640 - delta, y: 400, id: 1 },
      { x: 640 + delta, y: 400, id: 2 },
    ],
  });
  await pinch('touchStart', 40);
  await pinch('touchMove', 95);
  await pinch('touchEnd', 0);
  assert.ok((await widthOf('FR-NAQ')) > beforePinch * 1.5, 'Two-finger pinch should zoom in');

  // 9. 3D tabletop view toggle (aria-pressed, perspective transform, reduced motion, works with selection & zoom)
  await page.getByRole('button', { name: 'Reset view' }).click();
  const tiltBtn = page.getByRole('button', { name: 'Toggle 3D view' });
  assert.ok(await tiltBtn.isVisible(), '3D toggle button must be visible');
  assert.equal(await tiltBtn.getAttribute('aria-pressed'), 'false', '3D view must start off');
  assert.equal(await page.evaluate(() => document.body.classList.contains('view-3d')), false);
  assert.equal(
    await page.locator('#map').evaluate(el => getComputedStyle(el).transitionDuration),
    '0s',
    'prefers-reduced-motion: reduce must disable 3D tilt transition'
  );
  await tiltBtn.click();
  assert.equal(await tiltBtn.getAttribute('aria-pressed'), 'true', '3D toggle must set aria-pressed=true');
  assert.equal(await page.evaluate(() => document.body.classList.contains('view-3d')), true);
  const tiltTransform = await page.locator('#map').evaluate(el => getComputedStyle(el).transform);
  assert.ok(tiltTransform.startsWith('matrix3d('), `3D view must apply a 3D perspective transform, got: ${tiltTransform}`);
  // Zoom and selection continue to work while 3D view is active
  const before3dZoom = await widthOf('FR-NAQ');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  assert.ok((await widthOf('FR-NAQ')) > before3dZoom * 1.2, 'Zoom must still work in 3D view');
  await tiltBtn.click();
  assert.equal(await tiltBtn.getAttribute('aria-pressed'), 'false', '3D toggle must turn back off');
  assert.equal(await page.evaluate(() => document.body.classList.contains('view-3d')), false);
  await page.getByRole('button', { name: 'Reset view' }).click();

  // 10. Raised 3D relief plinth: evenodd enclave preservation (BE-VBR), Monaco Inset (MC),
  // multi-island Destinations (GB-SCT, NL-ZE), non-interactive layer order & unchanged #land focus order
  const landOrderBefore = await page.locator('#land path.state').evaluateAll(els => els.map(e => e.dataset.id));
  const layerOrder = await page.locator('#pan > g').evaluateAll(els => els.map(e => e.id));
  assert.ok(layerOrder.indexOf('relief-3d') < layerOrder.indexOf('markers'), '#markers must sit above #relief-3d');
  assert.ok(layerOrder.indexOf('landmark-3d') < layerOrder.indexOf('markers'), '#markers must sit above #landmark-3d');
  assert.equal(await page.locator('#relief-3d').evaluate(el => getComputedStyle(el).pointerEvents), 'none');
  assert.equal(await page.locator('#landmark-3d').evaluate(el => getComputedStyle(el).pointerEvents), 'none');

  for (const id of ['BE-VBR', 'MC', 'GB-SCT', 'NL-ZE']) {
    await dest(id).press('Enter');
    const reliefInfo = await page.evaluate(targetId => {
      const reliefPaths = [...document.querySelectorAll('#relief-3d path')];
      const baseD = document.querySelector(`path.state[data-id="${targetId}"]`).getAttribute('d');
      return {
        count: reliefPaths.length,
        allMatchD: reliefPaths.every(p => p.getAttribute('d') === baseD),
        allEvenOdd: reliefPaths.every(p => getComputedStyle(p).fillRule === 'evenodd'),
        hasDepthOffset: reliefPaths.some(p => (p.getAttribute('transform') || '').includes('translate(')),
        ringCount: (baseD.match(/M/g) || []).length,
      };
    }, id);
    assert.ok(reliefInfo.count >= 6, `${id}: expected shadow + 4 extruded sides + highlight cap, got ${reliefInfo.count}`);
    assert.ok(reliefInfo.allMatchD, `${id}: every #relief-3d path must duplicate the Destination outline (all rings / inset)`);
    assert.ok(reliefInfo.allEvenOdd, `${id}: #relief-3d paths must use fill-rule: evenodd`);
    assert.ok(reliefInfo.hasDepthOffset, `${id}: #relief-3d layers must have depth translation`);
    if (id === 'BE-VBR') assert.equal(reliefInfo.ringCount, 2, 'BE-VBR relief must preserve Brussels enclave inner ring');
    if (id === 'GB-SCT') assert.ok(reliefInfo.ringCount >= 50, 'GB-SCT relief must include all island rings');
    if (id === 'NL-ZE') assert.ok(reliefInfo.ringCount >= 6, 'NL-ZE relief must include all Zeeland islands');

    // Every city marker stays unobstructed and clickable above #relief-3d / #landmark-3d
    const pins = page.locator('#markers [role=button] .pin');
    const pinCount = await pins.count();
    assert.ok(pinCount >= 2, `${id}: expected at least 2 city pins`);
    for (let i = 0; i < pinCount; i++) {
      assert.ok(await pins.nth(i).evaluate(el => {
        const r = el.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[role=button]') === el.closest('[role=button]');
      }), `${id}: city pin ${i} obscured by 3D relief or landmark`);
    }
  }
  const landOrderAfter = await page.locator('#land path.state').evaluateAll(els => els.map(e => e.dataset.id));
  assert.deepEqual(landOrderAfter, landOrderBefore, '#land DOM/keyboard order must remain unchanged after selections');

  await page.getByRole('button', { name: 'Reset view' }).click();
  assert.equal(await page.locator('#relief-3d path').count(), 0, 'Reset view must clear #relief-3d');
  assert.equal(await page.locator('#landmark-3d *').count(), 0, 'Reset view must clear #landmark-3d');

  // 11. 3D scenic landmark dioramas across ALL 54 Destinations:
  // every Destination renders its named landmark with zero fallback, all 35 types have
  // distinct shape geometry (with bespoke icons for Eiffel Tower, Big Ben, Atomium, Kinderdijk),
  // shared types recolour via c1/c2/c3, and city markers remain unobstructed.
  const allLandmarks = await page.evaluate(() => {
    const out = {};
    for (const id of Object.keys(profiles).sort()) {
      out[id] = { profile: profiles[id].landmark, api: window.tour.landmark(id) };
    }
    return out;
  });
  const allIds = Object.keys(allLandmarks);
  assert.equal(allIds.length, 54, 'Expected 54 Destinations with landmark metadata');

  const geometryByType = new Map();
  const rawArtById = new Map();
  const iconCheckIds = new Set(['MC', 'BE-BRU', 'GB-LND', 'LU', 'FR-IDF', 'NL-ZH', 'GB-SCT', 'NL-ZE', 'FR-NAQ', 'BE-VBR']);

  for (const id of allIds) {
    assert.deepEqual(allLandmarks[id].api, allLandmarks[id].profile, `${id}: tour.landmark(id) must expose profile landmark`);
    await page.evaluate(targetId => window.tour.select(targetId), id);
    if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');

    const info = await page.evaluate(targetId => {
      const stage = document.querySelector('#landmark-3d .lm-stage');
      const art = stage?.querySelector('.lm-art');
      const label = stage?.querySelector('.lm-label text');
      const reliefCount = document.querySelectorAll('#relief-3d path').length;
      const mapRect = document.getElementById('map').getBoundingClientRect();
      const stageRect = stage ? stage.getBoundingClientRect() : null;
      const insetRect = document.querySelector('#frames rect')?.getBoundingClientRect();
      const lm = profiles[targetId].landmark;
      // Normalise palette colours so we verify distinct SVG geometry per landmark.type
      const artHtml = art ? art.innerHTML : '';
      const shapeSig = artHtml
        .replaceAll(lm.c1, 'C1')
        .replaceAll(lm.c2, 'C2')
        .replaceAll(lm.c3, 'C3');
      return {
        reliefCount,
        hasStage: Boolean(stage),
        fallback: stage?.dataset.landmarkFallback === 'true',
        typeAttr: stage?.dataset.landmarkType || null,
        labelText: label?.textContent || '',
        artHtml,
        shapeSig,
        artElements: art ? art.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line').length : 0,
        stageRect: stageRect ? { x: stageRect.x, y: stageRect.y, w: stageRect.width, h: stageRect.height } : null,
        mapRect: { x: mapRect.x, y: mapRect.y, w: mapRect.width, h: mapRect.height },
        insetRect: insetRect ? { x: insetRect.x, y: insetRect.y, w: insetRect.width, h: insetRect.height } : null,
      };
    }, id);

    const lm = allLandmarks[id].profile;
    assert.ok(info.reliefCount >= 6, `${id}: expected raised #relief-3d plinth`);
    assert.ok(info.hasStage, `${id}: missing #landmark-3d .lm-stage diorama`);
    assert.equal(info.fallback, false, `${id} (${lm.type}): must not fall back to generic landmark drawing`);
    assert.equal(info.typeAttr, lm.type, `${id}: stage data-landmark-type mismatch`);
    assert.equal(info.labelText, lm.name, `${id}: diorama label text mismatch`);
    assert.ok(info.artElements >= 4, `${id} (${lm.type}): expected rich multi-element SVG artwork, got ${info.artElements}`);
    assert.ok(info.stageRect && info.stageRect.w > 30 && info.stageRect.h > 30, `${id}: diorama bounding box too small`);
    assert.ok(
      info.stageRect.x + info.stageRect.w > info.mapRect.x &&
      info.stageRect.x < info.mapRect.x + info.mapRect.w &&
      info.stageRect.y + info.stageRect.h > info.mapRect.y &&
      info.stageRect.y < info.mapRect.y + info.mapRect.h,
      `${id}: diorama must render inside visible map canvas`
    );
    if (id === 'MC') {
      const cx = info.stageRect.x + info.stageRect.w / 2;
      const cy = info.stageRect.y + info.stageRect.h / 2;
      assert.ok(
        cx >= info.insetRect.x && cx <= info.insetRect.x + info.insetRect.w &&
        cy >= info.insetRect.y && cy <= info.insetRect.y + info.insetRect.h,
        'MC diorama must be anchored inside Monaco Inset frame'
      );
    }
    if (iconCheckIds.has(id)) {
      const pins = page.locator('#markers [role=button] .pin');
      const pinCount = await pins.count();
      for (let i = 0; i < pinCount; i++) {
        assert.ok(await pins.nth(i).evaluate(el => {
          const r = el.getBoundingClientRect();
          return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[role=button]') === el.closest('[role=button]');
        }), `${id}: city pin ${i} obscured by 3D diorama`);
      }
    }

    if (!geometryByType.has(lm.type)) geometryByType.set(lm.type, info.shapeSig);
    rawArtById.set(id, info.artHtml);
  }

  // All 35 landmark.type values must have pairwise-distinct geometry (including the 4 iconic bespoke drawings)
  assert.equal(geometryByType.size, 35, `Expected 35 distinct landmark types, got ${geometryByType.size}`);
  assert.equal(
    new Set(geometryByType.values()).size,
    35,
    'Every one of the 35 landmark.type values must have its own distinct SVG geometry'
  );
  for (const [id, type] of [
    ['FR-IDF', 'eiffel_tower'],
    ['GB-LND', 'big_ben'],
    ['BE-BRU', 'atomium'],
    ['NL-ZH', 'kinderdijk_windmills'],
  ]) {
    assert.equal(allLandmarks[id].profile.type, type);
    assert.ok(geometryByType.has(type), `Missing bespoke drawing for ${type}`);
  }
  // Shared landmark types must be recoloured using each Destination's c1/c2/c3 palette
  assert.notEqual(rawArtById.get('GB-SCT'), rawArtById.get('GB-WLS'), 'Shared castle type should recolour by Destination palette');
  assert.notEqual(rawArtById.get('MC'), rawArtById.get('NL-GE'), 'Shared palace type should recolour by Destination palette');

  // Reduced-motion behaviour for 3D diorama animations
  assert.equal(
    await page.locator('#landmark-3d').evaluate(el => el.getAnimations({ subtree: true }).length),
    0,
    'prefers-reduced-motion: reduce must suppress diorama animations'
  );
  const motionPage = await newPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  await motionPage.goto(url);
  await motionPage.locator('path.state[data-id="NL-ZH"]').press('Enter');
  assert.ok(
    (await motionPage.locator('#landmark-3d').evaluate(el => el.getAnimations({ subtree: true }).length)) >= 1,
    'prefers-reduced-motion: no-preference should animate 3D landmark diorama'
  );
  await motionPage.close();

  console.log('Map suite OK: all 54 destinations, inset, labels, controls, 3D relief/landmarks, touch & offline checks passed.');
});
