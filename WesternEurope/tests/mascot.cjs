const assert = require('node:assert/strict');
const fs = require('node:fs');
const offline = require('./offline.cjs');

offline(async ({ newPage, url, file }) => {
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(
    !/<\s*(img|image|audio|video|iframe|link)\b|base64,|@import|url\(\s*(?!["']?#)/i.test(html),
    'Built bundle must contain no external or raster assets'
  );

  // Slice 1: Tilly the red fox original inline SVG in #hud before #rally,
  // with travel scarf, rail satchel, distinct mood expressions, selectable speech bubble & non-selectable mute button.
  const page = await newPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    window.notes = [];
    window.audioCtxCount = 0;
    const NativeAudioContext = window.AudioContext;
    if (NativeAudioContext) {
      window.AudioContext = function WrappedAudioContext(...args) {
        window.audioCtxCount++;
        return new NativeAudioContext(...args);
      };
      window.AudioContext.prototype = NativeAudioContext.prototype;
    }
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.notes.push(this.frequency.value);
      return start.apply(this, args);
    };
  });
  const tune = () => page.evaluate(() => window.notes.splice(0));
  const audioCount = () => page.evaluate(() => window.audioCtxCount);
  await page.goto(url);

  const guide = page.getByRole('img', { name: 'Tilly the fox' });
  assert.ok(await guide.isVisible(), 'Expected Tilly the fox SVG to be visible');

  const placementAndArtwork = await page.evaluate(() => {
    const hud = document.getElementById('hud');
    const mascot = document.getElementById('mascot');
    const rally = document.getElementById('rally');
    const mute = document.getElementById('mute');
    if (!hud || !mascot || !rally || !mute) return null;
    const kids = [...hud.children];
    const svg = mascot.querySelector('svg');
    const bubble = mascot.querySelector('span');
    return {
      inHud: mascot.parentElement === hud,
      beforeRally: kids.indexOf(mascot) !== -1 && kids.indexOf(mascot) < kids.indexOf(rally),
      muteInHud: mute.parentElement === hud,
      svgShapes: svg ? svg.querySelectorAll('path,circle,ellipse,rect,polygon,line,polyline').length : 0,
      hasScarf: Boolean(svg && svg.querySelector('[data-part="scarf"]')),
      hasSatchel: Boolean(svg && svg.querySelector('[data-part="satchel"]')),
      hasTail: Boolean(svg && svg.querySelector('[data-part="tail"]')),
      moods: svg ? [...svg.querySelectorAll('.face')].map(el => el.dataset.moodFace).sort() : [],
      initialMood: mascot.dataset.mood || '',
      initialText: bubble ? bubble.textContent : '',
      bubbleUserSelect: bubble ? getComputedStyle(bubble).userSelect : '',
      bubblePointerEvents: bubble ? getComputedStyle(bubble).pointerEvents : '',
      muteUserSelect: getComputedStyle(mute).userSelect,
    };
  });
  assert.ok(placementAndArtwork, 'Expected #mascot, #rally, and #mute inside #hud');
  assert.ok(placementAndArtwork.inHud && placementAndArtwork.beforeRally, '#mascot must sit in #hud before #rally');
  assert.ok(placementAndArtwork.muteInHud, '#mute must sit in #hud');
  assert.ok(placementAndArtwork.svgShapes >= 12, `Expected detailed original SVG artwork, got ${placementAndArtwork.svgShapes} shapes`);
  assert.ok(placementAndArtwork.hasScarf, 'Tilly SVG must include a travel scarf');
  assert.ok(placementAndArtwork.hasSatchel, 'Tilly SVG must include a rail satchel');
  assert.ok(placementAndArtwork.hasTail, 'Tilly SVG must include a fox tail');
  assert.deepEqual(
    placementAndArtwork.moods,
    ['complete', 'correct', 'hover', 'idle', 'stamp', 'visit', 'wrong'],
    'Tilly SVG must define distinct facial expressions for all 7 moods'
  );
  assert.equal(placementAndArtwork.initialMood, 'idle');
  assert.equal(placementAndArtwork.initialText, 'Where to first?');
  assert.equal(placementAndArtwork.bubbleUserSelect, 'text', 'Speech bubble text must be selectable');
  assert.equal(placementAndArtwork.bubblePointerEvents, 'auto', 'Speech bubble must accept pointer selection');
  assert.equal(placementAndArtwork.muteUserSelect, 'none', 'Mute button must not be text-selectable');

  // Verify speech bubble text can actually be selected with the Selection API
  const selectedText = await page.evaluate(() => {
    const bubble = document.querySelector('#mascot span');
    const range = document.createRange();
    range.selectNodeContents(bubble);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const copied = sel.toString();
    sel.removeAllRanges();
    return copied;
  });
  assert.equal(selectedText, 'Where to first?', 'Speech bubble text must be copyable via Selection API');

  // Slice 2: Speech-bubble & mood reactions for hover, first visit (Stamp deduplicated),
  // restore, reset, repeat visit, tour:answer (wrong/correct), and completion (54/54 + #certificate-guide).
  const says = regex => page.locator('#mascot span').getByText(regex).waitFor();
  const visibleFaces = () => page.evaluate(() =>
    [...document.querySelectorAll('#mascot svg .face')]
      .filter(el => getComputedStyle(el).display !== 'none')
      .map(el => el.dataset.moodFace)
  );
  const brittany = page.locator('#labels text[data-id="FR-BRE"]');
  const munster = page.locator('#labels text[data-id="IE-M"]');

  await brittany.hover();
  await says(/Explore Brittany\?/);
  assert.deepEqual(await visibleFaces(), ['hover'], 'Hover must switch Tilly to hover expression');
  // Before any player gesture, AudioContext must NOT be constructed and zero notes play
  assert.equal(await audioCount(), 0, 'AudioContext must not be constructed before a player gesture');
  assert.deepEqual(await tune(), [], 'No sound may play before a player gesture');

  // Trusted player gesture unlocks WebAudio
  await page.keyboard.press('Shift');
  assert.equal(await audioCount(), 1, 'Trusted player gesture must construct AudioContext once');
  await munster.hover();
  const tick = await tune();
  assert.ok(tick.length > 0, 'Hover after gesture must play hover tick');
  await brittany.hover();
  await tune();

  // First visit awards Stamp, fires celebratory sparkles, plays stamp tune, and deduplicates against tour:select
  await brittany.click();
  await says(/Brittany.*stamp/i);
  assert.deepEqual(await visibleFaces(), ['stamp'], 'First visit Stamp must switch Tilly to stamp expression');
  const stamp = await tune();
  const stampSparkles = await page.locator('#mascot').evaluate(el => getComputedStyle(el, '::after').content);
  assert.ok(stampSparkles.includes('✦'), 'First visit Stamp must fire celebratory sparkles');

  // Reload emits tour:restore: calmly acknowledges restored Destination without constructing AudioContext or playing sound
  await page.reload();
  assert.equal(await audioCount(), 0, 'Reload must not construct AudioContext before a gesture');
  assert.deepEqual(await tune(), [], 'Restore on reload must not play sound');
  assert.ok(await page.getByRole('heading', { name: 'Brittany' }).isVisible());
  await says(/Back in Brittany/i);
  assert.deepEqual(await visibleFaces(), ['idle'], 'Restore must keep Tilly calm in idle expression');

  // Reset returns bubble to "Where to next?" and mood to idle (and trusted click unlocks audio)
  await page.getByRole('button', { name: 'Reset view' }).click();
  await says(/^Where to next\?$/);
  assert.deepEqual(await visibleFaces(), ['idle']);
  assert.equal(await audioCount(), 1, 'Clicking Reset view must unlock AudioContext');

  // Repeat visit (already stamped) triggers welcome-back reaction & visit mood
  await page.locator('.state[data-id="FR-BRE"]').press('Enter');
  await says(/Welcome back.*Brittany/i);
  assert.deepEqual(await visibleFaces(), ['visit'], 'Repeat visit must switch Tilly to visit expression');

  // Quiz answer events (wrong and correct)
  const answer = correct => page.evaluate(c =>
    dispatchEvent(new CustomEvent('tour:answer', { detail: { correct: c } })), correct);
  const mascotAnimations = () => page.locator('#mascot').evaluate(el => el.getAnimations({ subtree: true }).length);
  const sparkleState = () => page.locator('#mascot').evaluate(el => ({
    beforeBg: getComputedStyle(el, '::before').backgroundImage,
    afterContent: getComputedStyle(el, '::after').content,
  }));

  await tune();
  await answer(false);
  await says(/Try again/i);
  assert.deepEqual(await visibleFaces(), ['wrong'], 'Incorrect answer must switch Tilly to wrong expression');
  assert.equal((await sparkleState()).afterContent, 'none', 'Incorrect answer must not fire celebratory sparkles');
  const wrong = await tune();

  await answer(true);
  await says(/Correct/i);
  assert.deepEqual(await visibleFaces(), ['correct'], 'Correct answer must switch Tilly to correct expression');
  const right = await tune();
  const correctSparkles = await sparkleState();
  assert.ok(correctSparkles.beforeBg.includes('conic-gradient'), 'Correct answer must render celebratory burst');
  assert.ok(correctSparkles.afterContent.includes('✦'), 'Correct answer must render celebratory sparkles');
  assert.ok(await mascotAnimations() >= 2, 'Expected >= 2 mascot animations under prefers-reduced-motion: no-preference');

  // Reduced motion must suppress all mascot animations and sparkle bursts
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await answer(true);
  assert.equal(await mascotAnimations(), 0, 'prefers-reduced-motion: reduce must suppress all mascot animations');
  assert.equal((await sparkleState()).afterContent, 'none', 'prefers-reduced-motion: reduce must suppress sparkles');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // After reset clears active reaction, hovering another Destination updates bubble
  await page.keyboard.press('0');
  await says(/^Where to next\?$/);
  await munster.hover();
  await says(/Explore Munster\?/);
  assert.deepEqual(await visibleFaces(), ['hover']);

  // Reaching 54 / 54 moves Tilly into #certificate-guide with "All 54 stamps!" & complete mood + sparkles + fanfare
  await page.evaluate(() => {
    for (const p of document.querySelectorAll('.state')) {
      if (p.dataset.id !== 'MC') tour.select(p.dataset.id);
    }
  });
  await tune();
  await page.evaluate(() => tour.select('MC'));
  const dialog = page.getByRole('dialog');
  assert.ok(
    await dialog.locator('#certificate-guide').getByRole('img', { name: 'Tilly the fox' }).isVisible(),
    'Tilly must appear inside #certificate-guide on completion'
  );
  await says(/All 54 stamps/);
  assert.deepEqual(await visibleFaces(), ['complete'], 'Completion must switch Tilly to complete expression');
  assert.ok((await sparkleState()).afterContent.includes('✦'), 'Completion must render celebratory sparkles');
  assert.ok(await mascotAnimations() >= 2, 'Completion must animate under no-preference');

  // Closing the certificate returns #mascot into #hud before #rally
  await dialog.getByRole('button', { name: 'Back to map' }).click();
  await page.locator('#hud #mascot').waitFor();
  const returnedBeforeRally = await page.evaluate(() => {
    const kids = [...document.getElementById('hud').children];
    return kids.indexOf(document.getElementById('mascot')) < kids.indexOf(document.getElementById('rally'));
  });
  assert.ok(returnedBeforeRally, 'Closing certificate must return #mascot into #hud before #rally');

  // Note: 54th select triggers both stamp + completion fanfare; check distinctness of all 5 melodies
  const fanfare = await tune();
  const sounds = [tick, stamp, wrong, right, fanfare];
  assert.ok(sounds.every(notes => notes.length > 0), `Expected 5 non-empty melodies, got ${JSON.stringify(sounds)}`);
  assert.equal(new Set(sounds.map(String)).size, 5, 'All 5 sound effects must be pairwise distinct');

  // Mute button toggles aria-pressed, persists under western-europe-tour.muted, silences audio & resumes cleanly
  const mute = page.getByRole('button', { name: 'Mute sound' });
  assert.equal(await mute.getAttribute('aria-pressed'), 'false');
  await mute.click();
  assert.equal(await mute.getAttribute('aria-pressed'), 'true');
  assert.equal(
    await page.evaluate(() => localStorage.getItem('western-europe-tour.muted')),
    'true',
    'Mute setting must persist under western-europe-tour.muted'
  );
  await page.reload();
  assert.equal(await mute.getAttribute('aria-pressed'), 'true', 'Muted state must survive reload');
  await page.keyboard.press('Shift');
  assert.equal(await audioCount(), 0, 'AudioContext must not be constructed while muted');
  await answer(true);
  assert.deepEqual(await tune(), [], 'Muted state must suppress sound effects');
  await mute.click();
  assert.equal(await mute.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.evaluate(() => localStorage.getItem('western-europe-tour.muted')), 'false');
  assert.equal(await audioCount(), 1, 'Unmuting via click must construct AudioContext');
  await answer(true);
  assert.deepEqual(await tune(), right, 'Unmuting must restore sound playback');

  // Storage-unavailable mode (SecurityError) falls back to in-memory mute preference cleanly
  const memPage = await newPage({ viewport: { width: 1280, height: 800 } });
  await memPage.addInitScript(() => {
    window.notes = [];
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.notes.push(this.frequency.value);
      return start.apply(this, args);
    };
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('The operation is insecure.', 'SecurityError'); },
    });
  });
  await memPage.goto(url);
  const memMute = memPage.getByRole('button', { name: 'Mute sound' });
  assert.equal(await memMute.getAttribute('aria-pressed'), 'false');
  await memMute.click();
  assert.equal(await memMute.getAttribute('aria-pressed'), 'true', 'Mute toggle must work in memory when storage throws');
  await memPage.evaluate(() => dispatchEvent(new CustomEvent('tour:answer', { detail: { correct: true } })));
  assert.deepEqual(await memPage.evaluate(() => window.notes.splice(0)), []);
  await memMute.click();
  assert.equal(await memMute.getAttribute('aria-pressed'), 'false');
  await memPage.evaluate(() => dispatchEvent(new CustomEvent('tour:answer', { detail: { correct: true } })));
  assert.deepEqual(await memPage.evaluate(() => window.notes.splice(0)), right);
  await memPage.close();

  // Slice 5: Mobile #hud layout fits 320px viewport without horizontal or vertical overflow
  await page.setViewportSize({ width: 320, height: 740 });
  await page.evaluate(() => tour.select('FR-PAC'));
  const hudFit = await page.locator('#hud').evaluate(el => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  assert.ok(
    hudFit.scrollWidth <= hudFit.clientWidth && hudFit.scrollHeight <= hudFit.clientHeight,
    `Expected #hud to fit 320px mobile viewport without overflow, got ${JSON.stringify(hudFit)}`
  );

  console.log('Mascot suite OK: Tilly SVG, reactions, sparkles, reduced motion, WebAudio, mute persistence & mobile HUD passed.');
});
