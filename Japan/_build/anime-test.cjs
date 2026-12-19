const {visit, point} = require("./pointer.cjs");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

const indexUrl = pathToFileURL(path.join(__dirname, "../index.html")).href;

async function testMascotReactions(browser) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  page.setDefaultTimeout(2500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
  await page.clock.install();
  await page.goto(indexUrl);

  const mascot = page.locator("#mascot");
  assert.ok(await mascot.isVisible(), "Mascot Koharu should be visible on load");
  assert.ok((await mascot.locator("svg").count()) >= 1, "Mascot should render inline SVG art");
  assert.equal(await mascot.locator("img").count(), 0, "Mascot must not use external img elements");

  const bubble = mascot.getByRole("status");
  assert.ok(await bubble.isVisible(), "Mascot speech bubble should have role=status and be visible");
  assert.equal(await page.locator('[role="tooltip"]').count(), 1, "Only #stampTip may have role=tooltip");
  assert.match(await bubble.innerText(), /こはる/, "Initial greeting should introduce Koharu");

  // Hover reaction
  const hokkaido = page.getByLabel("北海道", {exact: true});
  const coords = await point(hokkaido);
  await page.mouse.move(...coords);
  assert.equal(await page.getByRole("tooltip").count(), 1, "Hovering should expose only #stampTip as role=tooltip");
  assert.match(await bubble.innerText(), /北海道/, "Speech bubble should react to hovering Hokkaido");

  // First click: new stamp reaction (must not be overwritten by prefectureselect)
  await visit(page, "main", "hokkaido");
  const stampText = await bubble.innerText();
  assert.match(stampText, /北海道/, "Stamp reaction should mention Hokkaido");
  assert.match(stampText, /1 \/ 47|stamp|ポン/i, "Stamp reaction should celebrate earning a stamp");

  // Re-visit already stamped prefecture: selection reaction (distinct from new stamp)
  await page.getByRole("button", {name: "Reset view"}).click();
  await visit(page, "main", "hokkaido");
  const revisitText = await bubble.innerText();
  assert.match(revisitText, /北海道/, "Selection reaction should mention Hokkaido");
  assert.notEqual(revisitText, stampText, "Re-visiting an already stamped prefecture should differ from new-stamp celebration");

  // Inset visit also triggers stamp reaction
  await page.getByRole("button", {name: "Reset view"}).click();
  await visit(page, "okinawa", "okinawa");
  const okinawaText = await bubble.innerText();
  assert.match(okinawaText, /沖縄県/, "Stamp reaction should work for Okinawa inset");
  assert.match(okinawaText, /2 \/ 47/, "Stamp reaction should reflect updated stamp count");

  assert.deepEqual(errors, []);
  await page.close();
}

async function testQuizAndCompletionReactions(browser) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  page.setDefaultTimeout(2500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(indexUrl);

  const mascot = page.locator("#mascot");
  const bubble = mascot.getByRole("status");

  // Correct quiz answer
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("quizanswer", {
      detail: {correct: true, prefId: "kyoto", type: "capital", score: 3, index: 3, total: 10}
    }));
  });
  const rightText = await bubble.innerText();
  assert.match(rightText, /京都府/, "Correct quiz reaction should name the prefecture");
  assert.ok(["happy", "excited"].includes(await mascot.getAttribute("data-mood")), "Correct answer should set happy/excited mood");

  // Wrong quiz answer
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("quizanswer", {
      detail: {correct: false, prefId: "osaka", type: "specialty", score: 3, index: 4, total: 10}
    }));
  });
  const wrongText = await bubble.innerText();
  assert.match(wrongText, /大阪府/, "Wrong quiz reaction should reveal/reference the prefecture");
  assert.notEqual(wrongText, rightText);
  assert.equal(await mascot.getAttribute("data-mood"), "oops", "Wrong answer should set oops mood");

  // Quiz finish (new best)
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("quizfinish", {
      detail: {score: 9, total: 10, best: 9, isNewBest: true}
    }));
  });
  const finishText = await bubble.innerText();
  assert.match(finishText, /9 \/ 10/, "Quiz finish reaction should show the final score");
  assert.match(finishText, /best/i, "New best finish should celebrate the record");
  assert.equal(await mascot.getAttribute("data-mood"), "excited");

  // 47/47 stamp completion
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("stampawarded", {
      detail: {id: "okinawa", count: 47, completed: true}
    }));
  });
  const completeText = await bubble.innerText();
  assert.match(completeText, /47 \/ 47/);
  assert.match(completeText, /日本一周 制覇/);

  assert.deepEqual(errors, []);
  await page.close();
}

async function testFxAndReducedMotion(browser) {
  // 1. Standard motion: sparkles and speed-lines play on stamp and selection
  const page = await browser.newPage({offline: true, reducedMotion: "no-preference"});
  page.setDefaultTimeout(2500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(indexUrl);

  const fx = page.locator("#fxLayer");
  assert.equal(await fx.count(), 1, "#fxLayer should exist");
  assert.equal(await fx.getAttribute("aria-hidden"), "true");
  assert.equal(await fx.evaluate(el => getComputedStyle(el).pointerEvents), "none", "#fxLayer must have pointer-events: none");

  await page.evaluate(() => {
    window._fxStarts = [];
    document.querySelector("#fxLayer").addEventListener("animationstart", e => {
      window._fxStarts.push(e.animationName);
    });
  });

  // Click Hokkaido -> new stamp
  const hokkaido = page.getByLabel("北海道", {exact: true});
  const coords = await point(hokkaido);
  await page.mouse.click(...coords);
  await page.waitForTimeout(450);

  const stampFx = await page.evaluate(() => [...window._fxStarts]);
  assert.ok(stampFx.length >= 2, `Expected speed-line + sparkle animations on stamp, got: ${JSON.stringify(stampFx)}`);
  assert.ok(new Set(stampFx).size >= 2, `Expected distinct speed-line and sparkle keyframes, got: ${JSON.stringify(stampFx)}`);

  // Reset and revisit Hokkaido -> selection-only moment also plays FX
  await page.getByRole("button", {name: "Reset view"}).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => { window._fxStarts = []; });
  const coords2 = await point(hokkaido);
  await page.mouse.click(...coords2);
  await page.waitForTimeout(450);

  const selectFx = await page.evaluate(() => [...window._fxStarts]);
  assert.ok(selectFx.length >= 2, `Expected FX animations on selection revisit, got: ${JSON.stringify(selectFx)}`);

  assert.deepEqual(errors, []);
  await page.close();

  // 2. Reduced motion: zero FX or mascot animations play
  const rmPage = await browser.newPage({offline: true, reducedMotion: "reduce"});
  rmPage.setDefaultTimeout(2500);
  const rmErrors = [];
  rmPage.on("pageerror", e => rmErrors.push(e.message));
  await rmPage.clock.install();
  await rmPage.goto(indexUrl);

  await rmPage.evaluate(() => {
    window._rmStarts = [];
    for (const sel of ["#fxLayer", "#mascot"]) {
      document.querySelector(sel).addEventListener("animationstart", e => {
        window._rmStarts.push(`${sel}:${e.animationName}`);
      });
    }
  });

  await visit(rmPage, "main", "tokyo");
  await rmPage.evaluate(() => {
    document.dispatchEvent(new CustomEvent("stampawarded", {
      detail: {id: "tokyo", count: 47, completed: true}
    }));
  });
  await rmPage.clock.fastForward(600);

  const rmStarts = await rmPage.evaluate(() => window._rmStarts);
  assert.deepEqual(rmStarts, [], `Expected zero FX/mascot animations under prefers-reduced-motion: reduce, got ${JSON.stringify(rmStarts)}`);
  assert.deepEqual(rmErrors, []);
  await rmPage.close();
}

async function testAudioAndMutePersistence(browser) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  page.setDefaultTimeout(2500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    window.__audioLog = {created: 0, tones: []};
    const RealAC = window.AudioContext || window.webkitAudioContext;
    class SpyAudioContext extends RealAC {
      constructor(...args) {
        super(...args);
        window.__audioLog.created++;
      }
      createOscillator() {
        const osc = super.createOscillator();
        const origStart = osc.start.bind(osc);
        osc.start = (...a) => {
          window.__audioLog.tones.push({type: osc.type, freq: Math.round(osc.frequency.value)});
          return origStart(...a);
        };
        return osc;
      }
    }
    window.AudioContext = SpyAudioContext;
    if (window.webkitAudioContext) window.webkitAudioContext = SpyAudioContext;
  });
  await page.clock.install();
  await page.goto(indexUrl);

  const mute = page.getByRole("button", {name: /mute/i});
  assert.ok(await mute.isVisible(), "Mute toggle button should be visible in header");
  assert.equal(await mute.getAttribute("aria-pressed"), "false", "Sound should default to unmuted");

  // Before first user gesture: hovering must NOT create AudioContext or play sound
  const hokkaido = page.getByLabel("北海道", {exact: true});
  const hCoords = await point(hokkaido);
  await page.mouse.move(...hCoords);
  const beforeGesture = await page.evaluate(() => ({
    created: window.__audioLog.created,
    tones: window.__audioLog.tones.length
  }));
  assert.equal(beforeGesture.created, 0, "AudioContext must not be created before first user gesture");
  assert.equal(beforeGesture.tones, 0, "No sounds may play before first user gesture");

  // First click unlocks audio and plays stamp "pon!"
  await visit(page, "main", "hokkaido");
  const afterStamp = await page.evaluate(() => ({
    created: window.__audioLog.created,
    tones: window.__audioLog.tones.length
  }));
  assert.ok(afterStamp.created >= 1, "AudioContext should initialize after first user gesture");
  assert.ok(afterStamp.tones >= 1, "Stamp award should play synthesized sound");

  // Hovering a different prefecture after gesture plays hover tick
  await page.getByRole("button", {name: "Reset view"}).click();
  await page.clock.fastForward(150);
  const aomoriCoords = await point(page.getByLabel("青森県", {exact: true}));
  await page.mouse.move(...aomoriCoords);
  const afterHover = await page.evaluate(() => window.__audioLog.tones.length);
  assert.ok(afterHover > afterStamp.tones, "Hovering after user gesture should play a subtle tick");

  // Quiz correct, wrong, and 47/47 fanfare each play tones
  let prev = afterHover;
  for (const [name, detail] of [
    ["quizanswer", {correct: true, prefId: "kyoto", type: "capital", score: 1, index: 1, total: 10}],
    ["quizanswer", {correct: false, prefId: "osaka", type: "specialty", score: 1, index: 2, total: 10}],
    ["stampawarded", {id: "okinawa", count: 47, completed: true}]
  ]) {
    await page.evaluate(([n, d]) => document.dispatchEvent(new CustomEvent(n, {detail: d})), [name, detail]);
    const now = await page.evaluate(() => window.__audioLog.tones.length);
    assert.ok(now > prev, `Event ${name} should play synthesized sound`);
    prev = now;
  }

  // Mute silences all SFX and persists across reload
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "true");
  const mutedBaseline = await page.evaluate(() => window.__audioLog.tones.length);
  await page.clock.fastForward(150);
  await page.mouse.move(...hCoords);
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("quizanswer", {
      detail: {correct: true, prefId: "tokyo", type: "outline", score: 2, index: 3, total: 10}
    }));
  });
  assert.equal(await page.evaluate(() => window.__audioLog.tones.length), mutedBaseline, "Muted state must silence SFX");

  // Reload remembers mute state
  await page.reload();
  assert.equal(await mute.getAttribute("aria-pressed"), "true", "Mute state must persist across reload");
  await visit(page, "main", "aomori");
  assert.equal(await page.evaluate(() => window.__audioLog.tones.length), 0, "Reloaded muted page must stay silent");

  // Unmute restores SFX and persists
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "false");
  await page.evaluate(() => {
    document.dispatchEvent(new CustomEvent("quizanswer", {
      detail: {correct: true, prefId: "tokyo", type: "outline", score: 1, index: 1, total: 10}
    }));
  });
  assert.ok((await page.evaluate(() => window.__audioLog.tones.length)) >= 1, "Unmuting should restore SFX");
  await page.reload();
  assert.equal(await mute.getAttribute("aria-pressed"), "false", "Unmuted state must persist across reload");

  // Storage-denied fallback must not throw
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
    get() { throw new DOMException("Storage denied", "SecurityError"); }
  }));
  await page.reload();
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "true", "Mute should still work in memory when localStorage throws");

  assert.deepEqual(errors, []);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: "chrome"});
  try {
    await testMascotReactions(browser);
    await testQuizAndCompletionReactions(browser);
    await testFxAndReducedMotion(browser);
    await testAudioAndMutePersistence(browser);
    console.log("anime-test: PASS");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
