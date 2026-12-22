const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const { prefectures } = require("./content.json");
const geo = require("./mapgeo.json");

const PAGE_URL = pathToFileURL(path.join(__dirname, "../index.html")).href;

// Independent ground-truth lookups from content.json and mapgeo.json
const AMBIGUOUS_FOODS = new Set(["りんご", "うなぎ", "お好み焼き", "みかん"]);
const prefByCapital = new Map(
  prefectures.map(p => [p.cities.find(c => c.capital).kanji, p])
);
const prefsByFood = new Map();
for (const p of prefectures) {
  for (const food of p.foods) {
    if (!prefsByFood.has(food)) prefsByFood.set(food, []);
    prefsByFood.get(food).push(p);
  }
}
function ringsToPath(rings) {
  return rings.map(r => "M" + r.join(" ") + "Z").join("");
}
const prefByOutlinePath = new Map();
for (const p of prefectures) {
  const rings = p.id === "okinawa" ? geo.views.okinawa.prefs.okinawa : geo.views.main.prefs[p.id];
  prefByOutlinePath.set(ringsToPath(rings), p);
  prefByOutlinePath.set(ringsToPath([rings[0]]), p);
}

/**
 * Inspect the currently rendered quiz question solely through public DOM/a11y seams
 * and independently resolve the true answer prefecture from content.json / mapgeo.json.
 */
async function readQuestion(dialog) {
  const progress = await dialog.locator(".quiz-progress").innerText();
  const choices = dialog.locator(".quiz-choices button");
  const choiceCount = await choices.count();
  assert.equal(choiceCount, 4, `Expected 4 choices at ${progress}, got ${choiceCount}`);

  const choiceLabels = [];
  for (let i = 0; i < 4; i++) {
    const label = (await choices.nth(i).locator("[lang='ja']").innerText()).trim();
    choiceLabels.push(label);
  }
  assert.equal(new Set(choiceLabels).size, 4, `Choices must be 4 distinct prefectures: ${choiceLabels}`);

  const svg = dialog.locator("svg[role='img']");
  let type;
  let answerPref;
  let clueKey;

  if (await svg.count()) {
    type = "outline";
    const svgBox = await svg.boundingBox();
    const pathEl = svg.locator("path").first();
    const d = await pathEl.getAttribute("d");
    assert.ok(d && d.length > 10, "Outline question must render non-empty SVG path");
    const pathBox = await pathEl.boundingBox();
    assert.ok(svgBox && pathBox && pathBox.width > 10 && pathBox.height > 10, "Outline shape must have visible rendered size");
    const fillRatio = Math.max(pathBox.width / svgBox.width, pathBox.height / svgBox.height);
    assert.ok(fillRatio >= 0.45, `Outline should fill frame recognisably (got ${(fillRatio * 100).toFixed(1)}%)`);
    answerPref = prefByOutlinePath.get(d);
    assert.ok(answerPref, "Outline path must correspond to a real prefecture in mapgeo.json");
    // Distant-island prefectures must frame their main island (rings[0]) so the silhouette isn't a tiny dot
    if (["okinawa", "tokyo", "nagasaki"].includes(answerPref.id)) {
      const raw = answerPref.id === "okinawa" ? geo.views.okinawa.prefs.okinawa : geo.views.main.prefs[answerPref.id];
      assert.equal(d, ringsToPath([raw[0]]), `${answerPref.id} outline should frame main ring`);
    }
    clueKey = `outline:${answerPref.id}`;
  } else {
    const badge = (await dialog.locator(".quiz-badge").innerText()).trim();
    const clue = (await dialog.locator(".quiz-clue").innerText()).trim();
    if (/capital/i.test(badge)) {
      type = "capital";
      answerPref = prefByCapital.get(clue);
      assert.ok(answerPref, `Capital clue "${clue}" must match a real prefectural capital`);
      clueKey = `capital:${clue}`;
    } else {
      type = "specialty";
      assert.ok(!AMBIGUOUS_FOODS.has(clue), `Ambiguous duplicate specialty "${clue}" must not be asked`);
      const owners = prefsByFood.get(clue) || [];
      assert.equal(owners.length, 1, `Specialty "${clue}" must uniquely identify 1 prefecture`);
      answerPref = owners[0];
      clueKey = `specialty:${clue}`;
    }
  }

  const answerIndex = choiceLabels.indexOf(answerPref.kanji);
  assert.ok(answerIndex >= 0, `True answer ${answerPref.kanji} must be among the 4 options (${choiceLabels})`);
  return { progress, type, answerPref, answerIndex, choices, choiceLabels, clueKey };
}

async function visibleFaces(mascotLocator) {
  return mascotLocator.locator("svg g.face").evaluateAll(groups =>
    groups
      .filter(g => getComputedStyle(g).display !== "none")
      .map(g => [...g.classList].find(c => c.startsWith("face-"))?.slice(5) || "")
  );
}

/**
 * Play a full 10-question round with a caller-specified pattern of right/wrong answers.
 * Returns { typesSeen, clueKeys, score }.
 */
async function playRound(page, dialog, rightMask, { verifyFeedback = false } = {}) {
  const typesSeen = new Set();
  const clueKeys = [];
  let score = 0;
  const quizMascot = dialog.locator("#quizMascot");
  const quizBubble = quizMascot.getByRole("status");

  for (let i = 0; i < 10; i++) {
    const q = await readQuestion(dialog);
    assert.match(q.progress, new RegExp(`${i + 1}\\s*/\\s*10`));
    typesSeen.add(q.type);
    clueKeys.push(q.clueKey);

    const pickRight = rightMask[i];
    const pickIdx = pickRight ? q.answerIndex : (q.answerIndex + 1) % 4;
    if (pickRight) score++;

    if (verifyFeedback && i === 0) {
      await require("./copy.cjs")(dialog.locator(".quiz-prompt"));
      assert.equal(await q.choices.first().evaluate(el => getComputedStyle(el).userSelect), "none");
      // Hovering a quiz option must not trigger the map's #stampTip tooltip
      await q.choices.nth(0).hover();
      assert.ok(await page.locator("#stampTip").isHidden(), "Hovering quiz choice must not show map tooltip");
    }

    await q.choices.nth(pickIdx).click();

    if (verifyFeedback) {
      for (let c = 0; c < 4; c++) {
        assert.ok(await q.choices.nth(c).isDisabled(), "Choice buttons must disable after answering");
      }
      const feedback = await dialog.locator(".quiz-feedback").innerText();
      const reaction = await quizBubble.innerText();
      assert.doesNotMatch(feedback, /こはる「/, "Quiz feedback must use English interface chrome");
      assert.doesNotMatch(reaction, /こはる「/, "Quiz mascot reaction must use English interface chrome");
      assert.ok(reaction.includes(q.answerPref.kanji), "Quiz mascot reaction should name the prefecture");
      if (pickRight) {
        assert.equal(await q.choices.nth(pickIdx).getAttribute("data-state"), "correct");
        assert.match(feedback, /correct/i);
        assert.deepEqual(await visibleFaces(quizMascot), ["happy"], "Correct answer should show Koharu's happy face inside quiz");
      } else {
        assert.equal(await q.choices.nth(pickIdx).getAttribute("data-state"), "wrong");
        assert.equal(await q.choices.nth(q.answerIndex).getAttribute("data-state"), "correct");
        assert.ok(feedback.includes(q.answerPref.kanji), "Wrong feedback should reveal the right prefecture");
        assert.deepEqual(await visibleFaces(quizMascot), ["oops"], "Wrong answer should show Koharu's oops face inside quiz");
      }
    }

    const nextBtn = dialog.getByRole("button", { name: i < 9 ? /Next/i : /result|finish/i });
    assert.ok(await nextBtn.isVisible(), "Advance button should appear after answering");
    await nextBtn.click();
  }

  assert.deepEqual([...typesSeen].sort(), ["capital", "outline", "specialty"], "Round must include all 3 question types");
  return { typesSeen, clueKeys, score };
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
    page.setDefaultTimeout(2500);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });

    await page.goto(PAGE_URL);

    // 1. HUD button launches 旅の達人 quiz dialog with visible Koharu inside; Back to map & Escape close it cleanly
    const quizBtn = page.getByRole("button", { name: /旅の達人/ });
    assert.ok(await quizBtn.isVisible(), "Quiz button should be visible in header");
    await quizBtn.click();

    const dialog = page.getByRole("dialog");
    assert.equal(await dialog.count(), 1, "Only one dialog should be open at a time");
    assert.ok(await dialog.isVisible(), "Quiz dialog should open");
    assert.match(await dialog.getByRole("heading").first().innerText(), /旅の達人/);

    const quizMascot = dialog.locator("#quizMascot");
    assert.ok(await quizMascot.isVisible(), "Koharu mascot should be visible inside the quiz modal");
    assert.equal(await quizMascot.locator("svg").count(), 1, "Quiz mascot should render inline SVG art");
    assert.deepEqual(await visibleFaces(quizMascot), ["idle"], "Quiz mascot should start with idle face");
    assert.equal(await dialog.getByRole("status").count(), 1, "Quiz dialog should expose a single role=status bubble");

    await dialog.getByRole("button", { name: "Back to map" }).click();
    assert.ok(!(await dialog.isVisible()), "Quiz dialog should close on Back to map");

    await quizBtn.click();
    assert.ok(await dialog.isVisible());
    await page.keyboard.press("Escape");
    assert.ok(!(await dialog.isVisible()), "Quiz dialog should close on Escape");

    // 2. Round 1: 7 / 10 across all 3 types, verifying instant feedback & visible Koharu reactions
    await quizBtn.click();
    const mask7 = [true, false, true, true, false, true, true, false, true, true];
    const r1 = await playRound(page, dialog, mask7, { verifyFeedback: true });

    const endText1 = await dialog.innerText();
    assert.match(endText1, /7\s*\/\s*10/);
    assert.match(endText1, /Best score:\s*7\s*\/\s*10/i);
    assert.match(endText1, /New best/i);
    assert.doesNotMatch(endText1, /日本マスター|見習いトラベラー|これから出発|こはる「/,
      "End screen must not show unasked-for Japanese-only rank titles or Japanese-only chrome");
    assert.deepEqual(await visibleFaces(quizMascot), ["excited"], "New best finish should show Koharu's excited face");
    assert.match(await quizMascot.getByRole("status").innerText(), /7 \/ 10/);

    // 3. Round 2 via "Play again": lower score (4 / 10) keeps best at 7 / 10 and randomizes questions
    await dialog.getByRole("button", { name: "Play again" }).click();
    assert.deepEqual(await visibleFaces(quizMascot), ["idle"], "Play again should reset Koharu to idle face");
    const mask4 = [true, false, false, true, false, true, false, false, true, false];
    const r2 = await playRound(page, dialog, mask4);
    assert.notDeepEqual(r2.clueKeys, r1.clueKeys, "New round should randomize questions");

    const endText2 = await dialog.innerText();
    assert.match(endText2, /4\s*\/\s*10/);
    assert.match(endText2, /Best score:\s*7\s*\/\s*10/i);
    assert.doesNotMatch(endText2, /New best/i);
    assert.deepEqual(await visibleFaces(quizMascot), ["happy"], "Non-record lower score should show Koharu's happy face");
    assert.match(await quizMascot.getByRole("status").innerText(), /4 \/ 10/);

    // 4. Reload persistence: best score (7) survives reload, beating it (9) updates and persists in UI
    await page.reload();
    await quizBtn.click();
    assert.match(await dialog.innerText(), /Best:\s*7\s*\/\s*10/i);

    const mask9 = [true, true, true, true, false, true, true, true, true, true];
    await playRound(page, dialog, mask9);
    const endText3 = await dialog.innerText();
    assert.match(endText3, /9\s*\/\s*10/);
    assert.match(endText3, /Best score:\s*9\s*\/\s*10/i);
    assert.match(endText3, /New best/i);
    assert.deepEqual(await visibleFaces(quizMascot), ["excited"]);

    await page.reload();
    await quizBtn.click();
    assert.match(await dialog.innerText(), /Best:\s*9\s*\/\s*10/i);
    await dialog.getByRole("button", { name: "Back to map" }).click();

    // 5. Mobile viewport (390x844): header buttons stay within viewport and quiz + Koharu fit cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    const headerOverflow = await page.evaluate(() => {
      const h = document.querySelector("header");
      return h.scrollWidth > h.clientWidth + 1;
    });
    assert.equal(headerOverflow, false, "Header should not overflow horizontally at 390px");
    const btnBox = await quizBtn.boundingBox();
    assert.ok(btnBox && btnBox.x >= 0 && btnBox.x + btnBox.width <= 390, "Quiz button must fit inside 390px viewport");
    await quizBtn.click();
    assert.ok(await dialog.isVisible());
    assert.ok(await quizMascot.isVisible(), "Quiz mascot should remain visible on 390px mobile viewport");
    const dlgBox = await dialog.boundingBox();
    assert.ok(dlgBox && dlgBox.width <= 390, "Quiz dialog must fit inside 390px viewport");
    await dialog.getByRole("button", { name: "Back to map" }).click();

    // 6. localStorage SecurityError fallback (matches stamp-test.cjs offline disk constraint)
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Storage denied", "SecurityError"); }
    }));
    await page.reload();
    await quizBtn.click();
    const mask6 = [true, true, false, true, false, true, false, true, false, true];
    await playRound(page, dialog, mask6);
    const endTextFallback = await dialog.innerText();
    assert.match(endTextFallback, /6\s*\/\s*10/);
    assert.match(endTextFallback, /Best score:\s*6\s*\/\s*10/i);

    assert.deepEqual(errors, [], `Unexpected errors: ${errors.join("; ")}`);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
