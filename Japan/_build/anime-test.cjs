const {visit, point} = require("./pointer.cjs");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");
const {prefectures} = require("./content.json");
const geo = require("./mapgeo.json");

const indexUrl = pathToFileURL(path.join(__dirname, "../index.html")).href;

// Independent ground-truth lookups for driving real Quiz rounds
const prefByCapital = new Map(prefectures.map(p => [p.cities.find(c => c.capital).kanji, p]));
const prefsByFood = new Map();
for (const p of prefectures) {
  for (const food of p.foods) {
    if (!prefsByFood.has(food)) prefsByFood.set(food, []);
    prefsByFood.get(food).push(p);
  }
}
const ringsToPath = rings => rings.map(r => "M" + r.join(" ") + "Z").join("");
const prefByOutlinePath = new Map();
for (const p of prefectures) {
  const rings = p.id === "okinawa" ? geo.views.okinawa.prefs.okinawa : geo.views.main.prefs[p.id];
  prefByOutlinePath.set(ringsToPath(rings), p);
  prefByOutlinePath.set(ringsToPath([rings[0]]), p);
}

async function visibleFaces(mascotLocator) {
  return mascotLocator.locator("svg g.face").evaluateAll(groups =>
    groups
      .filter(g => getComputedStyle(g).display !== "none")
      .map(g => [...g.classList].find(c => c.startsWith("face-"))?.slice(5) || "")
  );
}

async function resolveCurrentQuestion(dialog) {
  const choices = dialog.locator(".quiz-choices button");
  const labels = [];
  for (let i = 0; i < 4; i++) labels.push((await choices.nth(i).locator("[lang='ja']").innerText()).trim());
  let answerPref;
  if (await dialog.locator("svg[role='img']").count()) {
    const d = await dialog.locator("svg[role='img'] path").first().getAttribute("d");
    answerPref = prefByOutlinePath.get(d);
  } else {
    const badge = (await dialog.locator(".quiz-badge").innerText()).trim();
    const clue = (await dialog.locator(".quiz-clue").innerText()).trim();
    answerPref = /capital/i.test(badge) ? prefByCapital.get(clue) : prefsByFood.get(clue)[0];
  }
  assert.ok(answerPref, "Could not resolve quiz question from content/mapgeo");
  const answerIndex = labels.indexOf(answerPref.kanji);
  assert.ok(answerIndex >= 0, `True answer ${answerPref.kanji} missing from choices ${labels}`);
  return {choices, answerPref, answerIndex};
}

async function answerQuestion(dialog, correct, isLast) {
  const {choices, answerPref, answerIndex} = await resolveCurrentQuestion(dialog);
  const pickIdx = correct ? answerIndex : (answerIndex + 1) % 4;
  await choices.nth(pickIdx).click();
  return {
    answerPref,
    advance: () => dialog.getByRole("button", {name: isLast ? /result|finish/i : /Next/i}).click()
  };
}

async function visitAll47ByKeyboard(page) {
  const resetBtn = page.getByRole("button", {name: "Reset view"});
  for (let i = 0; i < prefectures.length; i++) {
    const pref = prefectures[i];
    const view = pref.id === "okinawa" ? "okinawa" : "main";
    const shape = page.locator(`#${view} path[data-id="${pref.id}"]`);
    await shape.focus();
    await page.keyboard.press("Enter");
    if (i < prefectures.length - 1) await resetBtn.click();
  }
}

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
  assert.deepEqual(await visibleFaces(mascot), ["idle"], "Mascot should start with idle face visible");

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
  assert.deepEqual(await visibleFaces(mascot), ["idle"]);

  // First click: new stamp reaction (must not be overwritten by prefectureselect)
  await visit(page, "main", "hokkaido");
  const stampText = await bubble.innerText();
  assert.match(stampText, /北海道/, "Stamp reaction should mention Hokkaido");
  assert.match(stampText, /1 \/ 47|stamp|ポン/i, "Stamp reaction should celebrate earning a stamp");
  assert.deepEqual(await visibleFaces(mascot), ["excited"], "New stamp should show excited face");

  // Re-visit already stamped prefecture: selection reaction (distinct from new stamp)
  await page.getByRole("button", {name: "Reset view"}).click();
  await visit(page, "main", "hokkaido");
  const revisitText = await bubble.innerText();
  assert.match(revisitText, /北海道/, "Selection reaction should mention Hokkaido");
  assert.notEqual(revisitText, stampText, "Re-visiting an already stamped prefecture should differ from new-stamp celebration");
  assert.deepEqual(await visibleFaces(mascot), ["happy"], "Revisit should show happy face");

  // Inset visit also triggers stamp reaction
  await page.getByRole("button", {name: "Reset view"}).click();
  await visit(page, "okinawa", "okinawa");
  const okinawaText = await bubble.innerText();
  assert.match(okinawaText, /沖縄県/, "Stamp reaction should work for Okinawa inset");
  assert.match(okinawaText, /2 \/ 47/, "Stamp reaction should reflect updated stamp count");
  assert.deepEqual(await visibleFaces(mascot), ["excited"]);

  assert.deepEqual(errors, []);
  await page.close();
}

async function testQuizAndCompletionReactions(browser) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  page.setDefaultTimeout(3000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(indexUrl);

  const mascot = page.locator("#mascot");
  const mapBubble = mascot.getByRole("status");

  // Drive real Quiz UI
  await page.getByRole("button", {name: /旅の達人/}).click();
  const dialog = page.getByRole("dialog");
  const quizMascot = dialog.locator("#quizMascot");
  const quizBubble = quizMascot.getByRole("status");
  assert.ok(await quizMascot.isVisible(), "Koharu should be visible inside the quiz modal above the backdrop");
  assert.deepEqual(await visibleFaces(quizMascot), ["idle"]);

  // Play real 10-question round: Q1 right, Q2 wrong, Q3-Q10 right -> 9 / 10 new best
  const mask = [true, false, true, true, true, true, true, true, true, true];
  for (let i = 0; i < 10; i++) {
    const step = await answerQuestion(dialog, mask[i], i === 9);
    const quizText = await quizBubble.innerText();
    const mapText = await mapBubble.innerText();
    assert.equal(quizText, mapText, "Quiz mascot and map mascot should stay in sync");
    assert.ok(quizText.includes(step.answerPref.kanji), "Reaction should name the answer prefecture");
    assert.doesNotMatch(quizText, /こはる「/, "Quiz mascot reaction must use English interface chrome");
    if (mask[i]) {
      assert.deepEqual(await visibleFaces(quizMascot), ["happy"], "Correct answer should show happy face inside quiz");
      assert.deepEqual(await visibleFaces(mascot), ["happy"]);
    } else {
      assert.deepEqual(await visibleFaces(quizMascot), ["oops"], "Wrong answer should show oops face inside quiz");
      assert.deepEqual(await visibleFaces(mascot), ["oops"]);
    }
    await step.advance();
  }

  // Finish screen reaction (9 / 10 new best)
  const finishText = await quizBubble.innerText();
  assert.match(finishText, /9 \/ 10/, "Quiz finish reaction should show the final score");
  assert.match(finishText, /best/i, "New best finish should celebrate the record");
  assert.deepEqual(await visibleFaces(quizMascot), ["excited"]);
  assert.deepEqual(await visibleFaces(mascot), ["excited"]);
  await dialog.getByRole("button", {name: "Back to map"}).click();

  // Real 47/47 stamp completion via keyboard visits
  await visitAll47ByKeyboard(page);
  assert.ok(await dialog.isVisible(), "47th stamp should open #album completion dialog");
  assert.ok(await dialog.getByText("日本一周 制覇", {exact: true}).isVisible());
  const completeText = await mapBubble.innerText();
  assert.match(completeText, /47 \/ 47/);
  assert.match(completeText, /日本一周 制覇/);
  assert.deepEqual(await visibleFaces(mascot), ["excited"]);

  assert.deepEqual(errors, []);
  await page.close();
}

async function testFxAndReducedMotion(browser) {
  // 1. Standard motion: map FX on stamp/revisit + modal FX inside #quiz and #album
  const page = await browser.newPage({offline: true, reducedMotion: "no-preference"});
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(indexUrl);

  const fx = page.locator("#fxLayer");
  const quizFx = page.locator("#quiz .fx-layer");
  const albumFx = page.locator("#album .fx-layer");
  for (const [name, loc] of [["#fxLayer", fx], ["#quiz .fx-layer", quizFx], ["#album .fx-layer", albumFx]]) {
    assert.equal(await loc.count(), 1, `${name} should exist`);
    assert.equal(await loc.getAttribute("aria-hidden"), "true", `${name} must be aria-hidden`);
    assert.equal(await loc.evaluate(el => getComputedStyle(el).pointerEvents), "none", `${name} must have pointer-events: none`);
  }

  await page.evaluate(() => {
    window._fxStarts = {map: [], quiz: [], album: []};
    document.querySelector("#fxLayer").addEventListener("animationstart", e => window._fxStarts.map.push(e.animationName));
    document.querySelector("#quiz .fx-layer").addEventListener("animationstart", e => window._fxStarts.quiz.push(e.animationName));
    document.querySelector("#album .fx-layer").addEventListener("animationstart", e => window._fxStarts.album.push(e.animationName));
  });

  // Click Hokkaido -> new stamp map FX
  const hokkaido = page.getByLabel("北海道", {exact: true});
  await page.mouse.click(...(await point(hokkaido)));
  await page.waitForTimeout(450);

  const stampFx = await page.evaluate(() => [...window._fxStarts.map]);
  assert.ok(stampFx.length >= 2, `Expected speed-line + sparkle animations on stamp, got: ${JSON.stringify(stampFx)}`);
  assert.ok(new Set(stampFx).size >= 2, `Expected distinct speed-line and sparkle keyframes, got: ${JSON.stringify(stampFx)}`);

  // Reset and revisit Hokkaido -> selection-only moment also plays map FX
  await page.getByRole("button", {name: "Reset view"}).click();
  await page.waitForTimeout(450);
  await page.evaluate(() => { window._fxStarts.map = []; });
  await page.mouse.click(...(await point(hokkaido)));
  await page.waitForTimeout(450);

  const selectFx = await page.evaluate(() => [...window._fxStarts.map]);
  assert.ok(selectFx.length >= 2, `Expected FX animations on selection revisit, got: ${JSON.stringify(selectFx)}`);
  await page.getByRole("button", {name: "Reset view"}).click();
  await page.waitForTimeout(450);

  // Finish a real Quiz round (9 / 10 new best) -> celebratory FX plays INSIDE #quiz modal layer
  await page.getByRole("button", {name: /旅の達人/}).click();
  const dialog = page.getByRole("dialog");
  for (let i = 0; i < 10; i++) {
    const step = await answerQuestion(dialog, i !== 0, i === 9);
    await step.advance();
  }
  await page.waitForTimeout(250);
  const quizModalFx = await page.evaluate(() => [...window._fxStarts.quiz]);
  assert.ok(quizModalFx.length >= 2, `Expected modal FX inside #quiz on new best finish, got: ${JSON.stringify(quizModalFx)}`);
  assert.ok(new Set(quizModalFx).size >= 2, `Expected distinct speed-line and sparkle keyframes inside #quiz, got: ${JSON.stringify(quizModalFx)}`);
  await dialog.getByRole("button", {name: "Back to map"}).click();

  // Complete remaining 46 prefectures -> 47/47 celebration plays FX INSIDE #album modal layer
  await page.evaluate(() => { window._fxStarts.album = []; });
  const resetBtn = page.getByRole("button", {name: "Reset view"});
  const remaining = prefectures.filter(p => p.id !== "hokkaido");
  for (let i = 0; i < remaining.length; i++) {
    const pref = remaining[i];
    const view = pref.id === "okinawa" ? "okinawa" : "main";
    const shape = page.locator(`#${view} path[data-id="${pref.id}"]`);
    await shape.focus();
    await page.keyboard.press("Enter");
    if (i < remaining.length - 1) await resetBtn.click();
  }
  await page.waitForTimeout(250);
  assert.ok(await dialog.isVisible(), "47/47 should open #album modal");
  const albumModalFx = await page.evaluate(() => [...window._fxStarts.album]);
  assert.ok(albumModalFx.length >= 2, `Expected modal FX inside #album on 47/47 certificate, got: ${JSON.stringify(albumModalFx)}`);
  assert.ok(new Set(albumModalFx).size >= 2, `Expected distinct speed-line and sparkle keyframes inside #album, got: ${JSON.stringify(albumModalFx)}`);

  assert.deepEqual(errors, []);
  await page.close();

  // 2. Reduced motion: zero FX or mascot animations play anywhere (map, quiz modal, album modal)
  const rmPage = await browser.newPage({offline: true, reducedMotion: "reduce"});
  rmPage.setDefaultTimeout(3000);
  const rmErrors = [];
  rmPage.on("pageerror", e => rmErrors.push(e.message));
  await rmPage.goto(indexUrl);

  await rmPage.evaluate(() => {
    window._rmStarts = [];
    for (const sel of ["#fxLayer", "#mascot", "#quiz .fx-layer", "#quizMascot", "#album .fx-layer"]) {
      document.querySelector(sel).addEventListener("animationstart", e => {
        window._rmStarts.push(`${sel}:${e.animationName}`);
      });
    }
  });

  // Real quiz round (10/10 new best)
  await rmPage.getByRole("button", {name: /旅の達人/}).click();
  const rmDialog = rmPage.getByRole("dialog");
  for (let i = 0; i < 10; i++) {
    const step = await answerQuestion(rmDialog, true, i === 9);
    await step.advance();
  }
  await rmDialog.getByRole("button", {name: "Back to map"}).click();

  // Real 47/47 completion
  await visitAll47ByKeyboard(rmPage);
  await rmPage.waitForTimeout(200);

  const rmStarts = await rmPage.evaluate(() => window._rmStarts);
  assert.deepEqual(rmStarts, [], `Expected zero FX/mascot animations under prefers-reduced-motion: reduce, got ${JSON.stringify(rmStarts)}`);
  assert.deepEqual(rmErrors, []);
  await rmPage.close();
}

async function testAudioAndMutePersistence(browser) {
  const page = await browser.newPage({offline: true, reducedMotion: "reduce"});
  page.setDefaultTimeout(3000);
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

  // First click unlocks audio and plays stamp sound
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

  // Revisiting an already-stamped prefecture plays tick (5 spec sounds only, no extra select chime)
  await page.clock.fastForward(150);
  await hokkaido.focus();
  await page.keyboard.press("Enter");
  const afterRevisit = await page.evaluate(() => window.__audioLog.tones.slice(0));
  assert.equal(afterRevisit.length - afterHover, 1, "Revisit should play the single-oscillator tick sound");
  await page.getByRole("button", {name: "Reset view"}).click();

  // Real Quiz UI: correct, wrong, and quiz finish fanfare each play synthesized tones
  await page.getByRole("button", {name: /旅の達人/}).click();
  const dialog = page.getByRole("dialog");
  let prev = afterRevisit.length;
  const q1 = await answerQuestion(dialog, true, false);
  let now = await page.evaluate(() => window.__audioLog.tones.length);
  assert.ok(now > prev, "Correct quiz answer should play synthesized sound");
  prev = now;
  await q1.advance();

  const q2 = await answerQuestion(dialog, false, false);
  now = await page.evaluate(() => window.__audioLog.tones.length);
  assert.ok(now > prev, "Wrong quiz answer should play synthesized sound");
  prev = now;
  await q2.advance();

  // Finish remaining questions to trigger quiz finish fanfare
  for (let i = 2; i < 10; i++) {
    const step = await answerQuestion(dialog, false, i === 9);
    if (i === 9) prev = await page.evaluate(() => window.__audioLog.tones.length);
    await step.advance();
  }
  const afterFinish = await page.evaluate(() => window.__audioLog.tones.length);
  assert.ok(afterFinish - prev >= 4, "Quiz finish should play multi-note fanfare even on low scores");
  await dialog.getByRole("button", {name: "Back to map"}).click();

  // Mute silences all SFX and persists across reload
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "true");
  const mutedBaseline = await page.evaluate(() => window.__audioLog.tones.length);
  await page.clock.fastForward(150);
  await page.mouse.move(...hCoords);
  await page.getByRole("button", {name: /旅の達人/}).click();
  await answerQuestion(dialog, true, false);
  await dialog.getByRole("button", {name: "Back to map"}).click();
  assert.equal(await page.evaluate(() => window.__audioLog.tones.length), mutedBaseline, "Muted state must silence SFX");

  // Reload remembers mute state
  await page.reload();
  assert.equal(await mute.getAttribute("aria-pressed"), "true", "Mute state must persist across reload");
  await visit(page, "main", "aomori");
  assert.equal(await page.evaluate(() => window.__audioLog.tones.length), 0, "Reloaded muted page must stay silent");

  // Unmute restores SFX and persists
  await mute.click();
  assert.equal(await mute.getAttribute("aria-pressed"), "false");
  const unmutedBaseline = await page.evaluate(() => window.__audioLog.tones.length);
  await page.getByRole("button", {name: /旅の達人/}).click();
  await answerQuestion(dialog, true, false);
  assert.ok((await page.evaluate(() => window.__audioLog.tones.length)) > unmutedBaseline, "Unmuting should restore SFX");
  await dialog.getByRole("button", {name: "Back to map"}).click();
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
