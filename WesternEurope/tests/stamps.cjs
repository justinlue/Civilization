const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

offline(async ({ newPage, url }) => {
  // Slice 1: First visit awards one Stamp with animation, updates tooltip & stamped state,
  // synchronously emits tour:stamp with the exact same detail reference; repeat visits & restore add none.
  const page = await newPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 800 } });
  await page.addInitScript(() => {
    window.awards = [];
    window.finishes = 0;
    window.addEventListener('tour:stamp', e => window.awards.push(e.detail));
    window.addEventListener('tour:complete', () => window.finishes++);
  });
  await page.goto(url);

  const progress = (p, n) => p.locator('#hud').getByText(n + ' / 54', { exact: true }).isVisible();
  assert.ok(await progress(page, 0), 'Expected initial counter 0 / 54 in #hud');

  // Register a downstream listener (like Tilly mascot) after stamps.html to verify WeakSet deduplication
  await page.evaluate(() => {
    const seen = new WeakSet();
    window.selectDedupe = [];
    window.addEventListener('tour:stamp', e => seen.add(e.detail));
    window.addEventListener('tour:select', e => {
      window.selectDedupe.push({ id: e.detail.id, stampedSync: seen.has(e.detail) });
    });
    const toast = document.getElementById('stamp-toast');
    window.stampAnimated = new Promise(resolve => {
      if (!toast) return resolve(false);
      toast.addEventListener('animationstart', () => resolve(true), { once: true });
    });
  });

  const brittany = page.locator('#labels text[data-id="FR-BRE"]');
  const brittanyPath = page.locator('path.state[data-id="FR-BRE"]');

  await brittany.hover();
  assert.match(await page.getByRole('tooltip').innerText(), /Unvisited/);

  await brittany.click();
  await page.getByText('Brittany stamped!', { exact: true }).waitFor();
  const animated = await page.evaluate(() => Promise.race([
    window.stampAnimated,
    new Promise(resolve => setTimeout(() => resolve(false), 1500)),
  ]));
  assert.ok(animated, 'Expected visible stamp animation on first visit');
  assert.ok(await progress(page, 1), 'Expected counter to increment to 1 / 54');
  assert.equal(await brittanyPath.getAttribute('data-stamped'), 'true', 'Expected map path stamped state');
  assert.deepEqual(await page.evaluate(() => window.awards), [{ id: 'FR-BRE', name: 'Brittany' }]);
  assert.deepEqual(await page.evaluate(() => window.selectDedupe), [{ id: 'FR-BRE', stampedSync: true }]);

  // Hovering Brittany after reset shows Stamped in tooltip
  await page.getByRole('button', { name: 'Reset view' }).click();
  await brittany.hover();
  assert.match(await page.getByRole('tooltip').innerText(), /Stamped/);

  // Repeat visit adds no stamp and emits no tour:stamp
  await brittany.click();
  await page.waitForTimeout(450);
  assert.equal(await brittanyPath.getAttribute('aria-pressed'), 'true');
  assert.ok(await progress(page, 1), 'Repeat visit must not increment stamp counter');
  assert.equal(await page.evaluate(() => window.awards.length), 1, 'Repeat visit must not emit tour:stamp');
  assert.deepEqual(
    await page.evaluate(() => window.selectDedupe[1]),
    { id: 'FR-BRE', stampedSync: false },
    'Repeat visit detail must not be marked stamped'
  );

  // Reload restores selection via tour:restore and must NOT re-award
  await page.reload();
  assert.equal(await brittanyPath.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await page.evaluate(() => window.awards), [], 'Reload tour:restore must not emit tour:stamp');

  // Slice 2: Progress survives reload under western-europe-tour.stamps (never usa-tour.),
  // repeat click after reload adds none, and storage-unavailable mode falls back to memory.
  assert.ok(await progress(page, 1), 'Expected 1 / 54 progress to survive reload');
  assert.equal(await brittanyPath.getAttribute('data-stamped'), 'true', 'Expected stamped state after reload');
  const storageSnapshot = await page.evaluate(() => ({
    keys: Object.keys(localStorage),
    stamps: JSON.parse(localStorage.getItem('western-europe-tour.stamps') || 'null'),
  }));
  assert.deepEqual(storageSnapshot.stamps, ['FR-BRE'], 'Expected FR-BRE stored under western-europe-tour.stamps');
  assert.ok(storageSnapshot.keys.length > 0 && storageSnapshot.keys.every(k => k.startsWith('western-europe-tour.')),
    `Expected all localStorage keys to use western-europe-tour. prefix, got: ${storageSnapshot.keys.join(', ')}`);
  assert.ok(!storageSnapshot.keys.some(k => k.startsWith('usa-tour.')), 'Must never use usa-tour. storage prefix');

  // Clicking Brittany again after reload must still add no stamp
  await page.getByRole('button', { name: 'Reset view' }).click();
  await brittany.click();
  await page.waitForTimeout(450);
  assert.ok(await progress(page, 1), 'Repeat visit after reload must keep counter at 1 / 54');
  assert.deepEqual(await page.evaluate(() => window.awards), [], 'Repeat visit after reload must not emit tour:stamp');

  // Slice 3: Reset stamps requires confirmation (cancel preserves Stamps & view; confirm clears both)
  const resetBtn = page.getByRole('button', { name: 'Reset stamps' });
  for (const confirmReset of [false, true]) {
    let sawDialog = false;
    page.once('dialog', dialog => {
      sawDialog = true;
      assert.equal(dialog.type(), 'confirm', 'Reset must ask for confirmation');
      confirmReset ? dialog.accept() : dialog.dismiss();
    });
    await resetBtn.click();
    assert.ok(sawDialog, 'Expected confirmation dialog on reset');
    assert.ok(await progress(page, confirmReset ? 0 : 1),
      confirmReset ? 'Confirmed reset must clear stamps to 0 / 54' : 'Cancelled reset must preserve 1 / 54');
    assert.equal(await brittanyPath.getAttribute('aria-pressed'), confirmReset ? 'false' : 'true',
      confirmReset ? 'Confirmed reset must reset map selection' : 'Cancelled reset must preserve selection');
    assert.equal(await brittanyPath.getAttribute('data-stamped'), confirmReset ? null : 'true');
    const persisted = await page.evaluate(() => localStorage.getItem('western-europe-tour.stamps'));
    assert.equal(Boolean(persisted && JSON.parse(persisted).length), !confirmReset,
      confirmReset ? 'Confirmed reset must clear persisted stamps' : 'Cancelled reset must keep persisted stamps');
    await page.reload();
    assert.ok(await progress(page, confirmReset ? 0 : 1));
    assert.equal(await brittanyPath.getAttribute('aria-pressed'), confirmReset ? 'false' : 'true');
    assert.deepEqual(await page.evaluate(() => window.awards), []);
  }
  await brittany.hover();
  assert.match(await page.getByRole('tooltip').innerText(), /Unvisited/);

  // Slice 4: Reaching 54 / 54 triggers celebration (respecting reduced motion), emits tour:complete,
  // opens Completion certificate with #certificate-guide slot & selectable text, and can be closed/reopened.
  const certificate = page.getByRole('dialog', { name: /certificate/i });
  await page.evaluate(() => {
    for (const p of document.querySelectorAll('path.state')) {
      if (p.dataset.id !== 'MC') tour.select(p.dataset.id);
    }
  });
  assert.ok(await progress(page, 53), 'Expected 53 / 54 after visiting 53 Destinations');
  assert.ok(!(await certificate.isVisible()), 'Certificate must not open before 54 / 54');
  assert.equal(await page.evaluate(() => window.finishes), 0, 'tour:complete must not emit before 54 / 54');

  await page.evaluate(() => {
    const seal = document.querySelector('#certificate strong');
    window.certAnimated = new Promise(resolve => {
      if (!seal) return resolve(false);
      seal.addEventListener('animationstart', () => resolve(true), { once: true });
    });
  });
  await page.evaluate(() => tour.select('MC'));
  assert.ok(await progress(page, 54), 'Expected 54 / 54 after visiting final Destination');
  assert.ok(await certificate.isVisible(), 'Expected Completion certificate to open at 54 / 54');
  assert.equal(await page.evaluate(() => window.finishes), 1, 'Expected tour:complete to emit once at 54 / 54');
  const certAnimated = await page.evaluate(() => Promise.race([
    window.certAnimated,
    new Promise(resolve => setTimeout(() => resolve(false), 1500)),
  ]));
  assert.ok(certAnimated, 'Expected celebration animation when prefers-reduced-motion is no-preference');
  assert.equal(await page.locator('#certificate #certificate-guide').count(), 1, 'Missing #certificate-guide slot for Tilly');

  const certText = await certificate.innerText();
  assert.match(certText, /54\s*\/\s*54/);
  assert.match(certText, /Western Europe/i);

  // Verify certificate text is selectable and copyable
  const selectedCertText = await page.evaluate(() => {
    const dlg = document.getElementById('certificate');
    if (getComputedStyle(dlg).userSelect === 'none') return '';
    const p = dlg.querySelector('p');
    const range = document.createRange();
    range.selectNodeContents(p);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    const text = sel.toString();
    sel.removeAllRanges();
    return text;
  });
  assert.ok(selectedCertText.includes('54'), `Expected selectable certificate copy, got: "${selectedCertText}"`);

  // Keyboard shortcuts inside open certificate must not leak to map reset ('0')
  await page.keyboard.press('0');
  assert.equal(await page.locator('path.state[data-id="MC"]').getAttribute('aria-pressed'), 'true',
    'Key 0 inside open certificate must not reset map');

  // Escape closes certificate; repeat visit does not reopen or re-emit tour:complete
  await page.keyboard.press('Escape');
  assert.ok(!(await certificate.isVisible()), 'Escape should close certificate');
  await page.evaluate(() => tour.select('MC'));
  assert.ok(!(await certificate.isVisible()), 'Repeat visit at 54 / 54 must not reopen certificate');
  assert.equal(await page.evaluate(() => window.finishes), 1, 'tour:complete must not re-emit on repeat visit');

  // Reload keeps 54 / 54, does not auto-open, and View certificate button reopens and closes cleanly
  await page.reload();
  assert.ok(await progress(page, 54), '54 / 54 must survive reload');
  assert.ok(!(await certificate.isVisible()), 'Reload at 54 / 54 must not auto-open certificate');
  assert.equal(await page.evaluate(() => window.finishes), 0, 'Reload must not re-emit tour:complete');
  await page.getByRole('button', { name: 'View certificate' }).click();
  assert.ok(await certificate.isVisible(), 'Clicking View certificate must reopen certificate');
  await certificate.getByRole('button', { name: 'Back to map' }).click();
  assert.ok(!(await certificate.isVisible()), 'Back to map button must close certificate');

  // Reduced motion disables toast and celebration animations while keeping full functionality
  const reducedPage = await newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  await reducedPage.goto(url);
  await reducedPage.evaluate(() => {
    for (const p of document.querySelectorAll('path.state')) tour.select(p.dataset.id);
  });
  assert.ok(await reducedPage.getByRole('dialog', { name: /certificate/i }).isVisible());
  const reducedAnimations = await reducedPage.evaluate(() => ({
    toast: document.getElementById('stamp-toast').getAnimations().length,
    seal: document.querySelector('#certificate strong').getAnimations().length,
  }));
  assert.deepEqual(reducedAnimations, { toast: 0, seal: 0 },
    'prefers-reduced-motion: reduce must suppress stamp and celebration animations');
  await reducedPage.close();

  // Storage-unavailable mode (SecurityError) still lets the player collect Stamps in memory
  const memPage = await newPage({ viewport: { width: 1280, height: 800 } });
  await memPage.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('The operation is insecure.', 'SecurityError'); },
    });
  });
  await memPage.goto(url);
  assert.ok(await progress(memPage, 0), 'Expected 0 / 54 with storage unavailable');
  await memPage.locator('#labels text[data-id="IE-M"]').click();
  await memPage.getByText('Munster stamped!', { exact: true }).waitFor();
  assert.ok(await progress(memPage, 1), 'Expected 1 / 54 in-memory with storage unavailable');
  await memPage.getByRole('button', { name: 'Reset view' }).click();
  await memPage.locator('#labels text[data-id="IE-M"]').hover();
  assert.match(await memPage.getByRole('tooltip').innerText(), /Stamped/);
  await memPage.close();

  console.log('Stamps suite OK: awarding, animation, persistence, reset confirm, 54/54 certificate, reduced motion & storage fallback passed.');
});
