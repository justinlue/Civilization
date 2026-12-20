/**
 * End-to-end verification of all 36 user stories in spec.md and all 16 user stories in
 * submenu-spec.md against the built Japan/index.html.
 * Runs offline against system Chrome via Playwright with zero network requests.
 */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const { point, visit } = require("./pointer.cjs");
const mapgeo = require("./mapgeo.json");
const content = require("./content.json");

const INDEX_PATH = path.join(__dirname, "../index.html");
const INDEX_URL = pathToFileURL(INDEX_PATH).href;
const MAX_BYTES = 4 * 1024 * 1024;
const AMBIGUOUS_FOODS = new Set(["りんご", "うなぎ", "お好み焼き", "みかん"]);
const SUBMENU_ENTRIES = [
  { name: "Attractions", key: "attractions", getDescription: p => p.entryDescriptions.attractions, getItems: p => p.spots },
  { name: "Specialties", key: "specialties", getDescription: p => p.entryDescriptions.specialties, getItems: p => p.foods },
  { name: "Transport", key: "transport", getDescription: p => p.entryDescriptions.transport, getItems: p => [p.access] },
  { name: "Landscapes", key: "landscapes", getDescription: p => p.landscapes.description, getItems: p => p.landscapes.items },
  { name: "Natural resources", key: "naturalResources", getDescription: p => p.naturalResources.description, getItems: p => p.naturalResources.items },
];

// Ground-truth lookups for independent quiz verification
const prefByCapital = new Map(
  content.prefectures.map(p => [p.cities.find(c => c.capital).kanji, p])
);
const prefsByFood = new Map();
for (const p of content.prefectures) {
  for (const food of p.foods) {
    if (!prefsByFood.has(food)) prefsByFood.set(food, []);
    prefsByFood.get(food).push(p);
  }
}
const ringsToPath = rings => rings.map(r => "M" + r.join(" ") + "Z").join("");
const prefByOutlinePath = new Map();
for (const p of content.prefectures) {
  const rings = p.id === "okinawa" ? mapgeo.views.okinawa.prefs.okinawa : mapgeo.views.main.prefs[p.id];
  prefByOutlinePath.set(ringsToPath(rings), p);
  prefByOutlinePath.set(ringsToPath([rings[0]]), p);
}

function attachGuards(page, errors) {
  page.on("pageerror", e => errors.push(`pageerror: ${e.message}`));
  page.on("console", msg => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
  });
  page.on("request", req => {
    if (!req.url().startsWith("file:")) errors.push(`external request: ${req.url()}`);
  });
}

async function visibleFaces(mascotLocator) {
  return mascotLocator.locator("svg g.face").evaluateAll(groups =>
    groups
      .filter(g => getComputedStyle(g).display !== "none")
      .map(g => [...g.classList].find(c => c.startsWith("face-"))?.slice(5) || "")
  );
}

function verifyStaticDeliverable() {
  const stat = fs.statSync(INDEX_PATH);
  assert.ok(stat.size > 50_000 && stat.size < MAX_BYTES,
    `Expected index.html under 4 MB, got ${stat.size} bytes`);

  const html = fs.readFileSync(INDEX_PATH, "utf8");

  // Stories 1, 35, 36: Zero external assets, CDN links, webfonts, or media tags
  const httpMatches = [...new Set(html.match(/https?:\/\/[^\s"'<>)]+/g) || [])];
  assert.deepEqual(httpMatches, ["http://www.w3.org/2000/svg"],
    `Unexpected external URLs in index.html: ${JSON.stringify(httpMatches)}`);
  assert.deepEqual(html.match(/<(link|img|audio|video|iframe|object|embed|source)\b[^>]*>/gi) || [], [],
    "index.html must not contain external link/media tags");
  assert.deepEqual(html.match(/<script\b[^>]*\bsrc\s*=/gi) || [], [],
    "index.html must not load external scripts");
  assert.deepEqual(html.match(/@import|@font-face|url\(/gi) || [], [],
    "index.html must not reference external stylesheets, webfonts, or CSS url()");

  // Embedded JSON parity with mapgeo.json and content.json
  const extractJson = id => {
    const startTag = html.indexOf(`<script id="${id}"`);
    assert.ok(startTag >= 0, `Missing <script id="${id}">`);
    const start = html.indexOf(">", startTag) + 1;
    const end = html.indexOf("</script>", start);
    return JSON.parse(html.slice(start, end));
  };
  assert.deepEqual(extractJson("geometry"), mapgeo,
    "Embedded #geometry JSON must match mapgeo.json");
  assert.deepEqual(extractJson("content"), content,
    "Embedded #content JSON must match content.json");

  // Submenu US 5 & 16: all 47 prefectures carry non-empty entryDescriptions, landscapes, and naturalResources
  assert.equal(content.prefectures.length, 47, "Expected 47 prefectures in content.json");
  for (const p of content.prefectures) {
    for (const key of ["attractions", "specialties", "transport"]) {
      assert.ok(typeof p.entryDescriptions?.[key] === "string" && p.entryDescriptions[key].trim().length > 0,
        `${p.id} missing entryDescriptions.${key}`);
    }
    for (const field of ["landscapes", "naturalResources"]) {
      assert.ok(typeof p[field]?.description === "string" && p[field].description.trim().length > 0,
        `${p.id} missing ${field}.description`);
      assert.ok(Array.isArray(p[field].items) && p[field].items.length >= 2 && p[field].items.length <= 3,
        `${p.id} ${field}.items must contain 2-3 items`);
      for (const item of p[field].items) {
        assert.ok(typeof item === "string" && item.trim().length > 0, `${p.id} has blank ${field} item`);
      }
    }
  }

  return stat.size;
}

function findPythonInterpreter() {
  const candidates = [];
  if (process.env.PYTHON) candidates.push(process.env.PYTHON);
  candidates.push("python3", "python", "py");
  if (process.env.PYENV_ROOT) {
    const versionsDir = path.join(process.env.PYENV_ROOT, "versions");
    if (fs.existsSync(versionsDir)) {
      for (const entry of fs.readdirSync(versionsDir).sort().reverse()) {
        const exe = path.join(versionsDir, entry, "python.exe");
        if (fs.existsSync(exe)) candidates.push(exe);
      }
    }
  }
  for (const cmd of candidates) {
    const check = spawnSync(cmd, ["-I", "-B", "--version"], { encoding: "utf8" });
    if (check.status === 0) return cmd;
  }
  throw new Error("Could not find a working Python interpreter to run _build/validate_test.py (set PYTHON env var).");
}

function verifyValidatorContract() {
  // Submenu US 16: validator rejects missing, empty, or placeholder entryDescriptions/landscapes/naturalResources
  const python = findPythonInterpreter();
  const testPath = path.join(__dirname, "validate_test.py");
  execFileSync(python, ["-I", "-B", testPath], { stdio: "pipe", encoding: "utf8" });
}

async function assertInlineSubmenuSvg(panel, label) {
  const svg = panel.locator("svg");
  assert.equal(await svg.count(), 1, `${label}: expected exactly one inline SVG illustration`);
  assert.equal(await svg.first().isVisible(), true, `${label}: SVG illustration should be visible`);
  const svgHtml = await svg.first().evaluate(el => el.outerHTML);
  assert.equal(/<img\b|data:|href\s*=\s*["']https?:|url\(/i.test(svgHtml), false,
    `${label}: inline SVG must not contain raster/base64, external href, or url() refs`);
  assert.equal(await panel.locator("img").count(), 0, `${label}: tabpanel must not contain <img>`);
  return svgHtml;
}

async function installAudioSpy(page) {
  await page.addInitScript(() => {
    window.__audioLog = { created: 0, tones: 0 };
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
          window.__audioLog.tones++;
          return origStart(...a);
        };
        return osc;
      }
    }
    window.AudioContext = SpyAudioContext;
    if (window.webkitAudioContext) window.webkitAudioContext = SpyAudioContext;
  });
}

async function verifyCoreMapFxAndAudio(browser) {
  // Stories 1–10, 12–15, 20–23, 26–29: normal motion + WebAudio + hover/zoom/pan/select/stamp/insets
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "no-preference",
    viewport: { width: 1280, height: 800 }
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  attachGuards(page, errors);
  await installAudioSpy(page);
  await page.goto(INDEX_URL);

  // Stories 2, 3, 4, 5: 47 prefectures across 3 views, 8 regions coloured & legend, kanji labels
  const mapAudit = await page.evaluate((expected) => {
    const mainIds = [...document.querySelectorAll("#main path[data-id]")].map(p => p.dataset.id);
    const okiIds = [...document.querySelectorAll("#okinawa path[data-id]")].map(p => p.dataset.id);
    const ogaIds = [...document.querySelectorAll("#ogasawara path[data-id]")].map(p => p.dataset.id);
    const allIds = [...new Set([...mainIds, ...okiIds, ...ogaIds])];
    const wrongFill = [...document.querySelectorAll("path[data-id]")].filter(p => {
      const pref = expected.prefectures.find(x => x.id === p.dataset.id);
      return p.getAttribute("fill") !== expected.regions[pref.region][2];
    }).map(p => p.dataset.id);
    const legendItems = [...document.querySelectorAll("#legend li")].map(li => li.textContent.trim());
    const mainLabels = [...document.querySelectorAll("#main .labels text")].map(t => t.textContent);
    const okiLabels = [...document.querySelectorAll("#okinawa .labels text")].map(t => t.textContent);
    const ogaLabels = [...document.querySelectorAll("#ogasawara .labels text")].map(t => t.textContent);
    return { mainIds, okiIds, ogaIds, allIds, wrongFill, legendItems, mainLabels, okiLabels, ogaLabels };
  }, content);

  assert.equal(mapAudit.mainIds.length, 46);
  assert.deepEqual(mapAudit.okiIds.sort(), ["kagoshima", "okinawa"]);
  assert.deepEqual(mapAudit.ogaIds, ["tokyo"]);
  assert.equal(mapAudit.allIds.length, 47);
  assert.deepEqual(mapAudit.wrongFill, [], "Every prefecture must be coloured by its Region");
  assert.equal(mapAudit.legendItems.length, 8);
  for (const [jp, en] of Object.values(content.regions)) {
    assert.ok(mapAudit.legendItems.some(t => t.includes(jp) && t.includes(en)),
      `Legend missing region ${en} / ${jp}`);
  }
  assert.equal(mapAudit.mainLabels.length, 46);
  assert.deepEqual(mapAudit.okiLabels.sort(), ["奄美", "沖縄"]);
  assert.deepEqual(mapAudit.ogaLabels, ["母島"]);

  // Stories 6, 7, 27, 29: hover highlights edges, shows tooltip, mascot reacts, zero audio before gesture
  const hokkaido = page.getByLabel("北海道", { exact: true });
  const homeBox = await hokkaido.boundingBox();
  const hCoords = await point(hokkaido);
  const strokeBefore = await hokkaido.evaluate(el => [getComputedStyle(el).stroke, getComputedStyle(el).strokeWidth]);
  await page.mouse.move(...hCoords);
  const strokeHover = await hokkaido.evaluate(el => [getComputedStyle(el).stroke, getComputedStyle(el).strokeWidth]);
  assert.notDeepEqual(strokeHover, strokeBefore, "Hovering prefecture must highlight its edges");
  assert.match(await page.getByRole("tooltip").innerText(), /北海道.*札幌.*Uncollected/s);
  assert.match(await page.locator("#mascot").getByRole("status").innerText(), /北海道/);
  assert.equal(await page.evaluate(() => window.__audioLog.created), 0,
    "AudioContext must not initialize before user gesture");

  // Stories 8, 9, 10: dblclick zooms without selecting, wheel zooms, drag pans, + / - / reset buttons work
  await page.mouse.dblclick(...hCoords);
  await page.waitForTimeout(450);
  assert.ok((await hokkaido.boundingBox()).width > homeBox.width, "Double-click should zoom in");
  assert.ok(await page.locator("#profile").isHidden(), "Double-click should not select prefecture");
  assert.match(await page.locator("#rally").innerText(), /0 \/ 47/);

  await page.getByRole("button", { name: "Reset view" }).click();
  await page.waitForTimeout(550);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(550);
  const zoomedInW = (await hokkaido.boundingBox()).width;
  assert.ok(zoomedInW > homeBox.width * 1.3, `Expected Zoom in > 1.3x: home=${homeBox.width}, zoomedIn=${zoomedInW}`);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await page.waitForTimeout(550);
  const zoomedOutW = (await hokkaido.boundingBox()).width;
  assert.ok(Math.abs(zoomedOutW - homeBox.width) < 1.5, `Expected Zoom out back to home: home=${homeBox.width}, zoomedOut=${zoomedOutW}`);

  await page.mouse.move(...hCoords);
  await page.mouse.wheel(0, -160);
  await page.waitForTimeout(150);
  const afterWheel = await hokkaido.boundingBox();
  assert.ok(afterWheel.width > homeBox.width);
  await page.mouse.down();
  await page.mouse.move(hCoords[0] - 50, hCoords[1] + 30, { steps: 5 });
  await page.mouse.up();
  assert.ok(Math.abs((await hokkaido.boundingBox()).x - (afterWheel.x - 50)) < 2);

  await page.getByRole("button", { name: "Reset view" }).click();
  await page.waitForTimeout(430);

  // Stories 12, 13, 22, 26, 27, 28, 29: click selects, flies, styles, awards stamp + FX + imprint + SFX
  await page.evaluate(() => {
    window._fx = [];
    window._rallyAnim = 0;
    document.querySelector("#fxLayer").addEventListener("animationstart", e => window._fx.push(e.animationName));
    document.querySelector("#rally").addEventListener("animationstart", () => window._rallyAnim++);
  });
  const hCoords2 = await point(hokkaido);
  await page.mouse.click(...hCoords2);
  await page.waitForTimeout(700);

  assert.equal(await hokkaido.getAttribute("aria-pressed"), "true");
  assert.ok((await hokkaido.boundingBox()).width > homeBox.width, "Selecting prefecture should fly to frame it");
  assert.match(await page.locator("#rally").innerText(), /1 \/ 47/);
  assert.equal(await page.evaluate(() => window._rallyAnim), 1, "New stamp should play #rally imprint animation");
  const fxNames = await page.evaluate(() => [...new Set(window._fx)]);
  assert.ok(fxNames.length >= 2, `Expected speed-line + sparkle FX animations, got ${JSON.stringify(fxNames)}`);
  assert.ok((await page.evaluate(() => window.__audioLog.tones)) >= 1, "Stamp should play WebAudio SFX");
  assert.match(await page.locator("#mascot").getByRole("status").innerText(), /北海道.*1 \/ 47/);

  // Story 29: Mute toggles, silences SFX, and persists across reload
  const muteBtn = page.getByRole("button", { name: /mute/i });
  await muteBtn.click();
  assert.equal(await muteBtn.getAttribute("aria-pressed"), "true");
  const tonesWhenMuted = await page.evaluate(() => window.__audioLog.tones);
  await page.getByRole("button", { name: "Reset view" }).click();
  await page.waitForTimeout(430);
  await page.mouse.move(...(await point(page.getByLabel("青森県", { exact: true }))));
  assert.equal(await page.evaluate(() => window.__audioLog.tones), tonesWhenMuted, "Muted state must silence SFX");

  // Story 23 & 29 reload persistence: stamps + mute both survive reload
  await page.reload();
  assert.match(await page.locator("#rally").innerText(), /1 \/ 47/, "Stamp count must persist across reload");
  assert.equal(await muteBtn.getAttribute("aria-pressed"), "true", "Mute state must persist across reload");
  await muteBtn.click(); // unmute cleanly
  assert.equal(await muteBtn.getAttribute("aria-pressed"), "false");

  // Cross-feature race check: clicking a prefecture and immediately opening Quiz or Stamp Rally
  // within the 250ms dblclick-disambiguation window must cancel the pending visit.
  const aomoriCoords = await point(page.getByLabel("青森県", { exact: true }));
  await page.mouse.click(...aomoriCoords);
  await page.getByRole("button", { name: /旅の達人/ }).click();
  await page.waitForTimeout(400);
  assert.ok(await page.locator("#profile").isHidden(),
    "Opening Quiz within 250ms of clicking a prefecture must cancel pending prefecture selection");
  assert.match(await page.locator("#rally").innerText(), /1 \/ 47/,
    "Cancelled pending visit must not award a stamp while Quiz is open");
  await page.getByRole("dialog").getByRole("button", { name: "Back to map" }).click();

  await page.mouse.click(...aomoriCoords);
  await page.getByRole("button", { name: /Stamp rally/ }).click();
  await page.waitForTimeout(400);
  assert.ok(await page.locator("#profile").isHidden(),
    "Opening Stamp rally within 250ms of clicking a prefecture must cancel pending selection");
  assert.match(await page.locator("#rally").innerText(), /1 \/ 47/,
    "Cancelled pending visit must not award a stamp while Stamp rally is open");
  await page.getByRole("dialog").getByRole("button", { name: "Back to map" }).click();

  assert.deepEqual(errors, [], `Core map/FX/audio errors: ${errors.join("; ")}`);
  await page.close();
}

async function verifyFull47TourInsetsAndQuiz(browser) {
  // Stories 14–25, 27, 29–32: all 47 prefectures & cities, insets, reset w/ confirm, 47/47 certificate, quiz round
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 800 }
  });
  page.setDefaultTimeout(3000);
  const errors = [];
  attachGuards(page, errors);
  await installAudioSpy(page);
  await page.clock.install();
  await page.goto(INDEX_URL);

  const profile = page.locator("#profile");
  const reset = page.getByRole("button", { name: "Reset view" });
  const rallyBtn = page.getByRole("button", { name: /Stamp rally/ });
  const dialog = page.getByRole("dialog");

  // Stories 20 & 21 + Submenu US 10: Inset interaction & compact city cards (no submenu)
  for (const [view, id, cityId] of [
    ["ogasawara", "tokyo", "ogasawara"],
    ["okinawa", "kagoshima", "amami"],
    ["okinawa", "okinawa", "naha"]
  ]) {
    await visit(page, view, id);
    const cityPin = page.locator(`#${view} [data-city="${cityId}"]`);
    assert.ok(await cityPin.isVisible(), `Expected inset city pin ${cityId} in #${view}`);
    await cityPin.click();
    assert.equal(await profile.getByRole("tablist").count(), 0,
      `City card ${cityId} must stay compact without a submenu`);
    const city = content.prefectures.find(p => p.id === id).cities.find(c => c.id === cityId);
    const cardText = await profile.innerText();
    for (const f of [city.kanji, city.kana, city.romaji, ...city.spots, ...city.foods, city.access]) {
      assert.ok(cardText.includes(f), `City card for ${cityId} missing ${f}`);
    }
    await profile.getByRole("button", { name: "Back to profile" }).click();
    assert.equal(await profile.getByRole("tablist").isVisible(), true,
      `Returning from ${cityId} city card must restore profile submenu`);
    await reset.click();
  }
  assert.match(await rallyBtn.innerText(), /3 \/ 47/);

  // Story 24: Reset stamps with confirm (dismiss keeps stamps; accept clears & persists)
  await rallyBtn.click();
  const eraseBtn = dialog.getByRole("button", { name: "Reset stamps" });
  page.once("dialog", d => d.dismiss());
  await eraseBtn.click();
  assert.match(await rallyBtn.innerText(), /3 \/ 47/, "Dismissing reset confirm must keep stamps");
  page.once("dialog", d => d.accept());
  await eraseBtn.click();
  assert.match(await rallyBtn.innerText(), /0 \/ 47/, "Accepting reset confirm must clear stamps");
  await page.reload();
  assert.match(await rallyBtn.innerText(), /0 \/ 47/, "Reset must persist across reload");

  // Stories 14–19, 22, 25 + Submenu US 1–5, 9–13:
  // Tour all 47 prefectures, verify all 5 submenu entries + 235 distinct inline SVGs + city markers, earn 47/47 certificate
  let totalCitiesVerified = 0;
  const seenArt = Object.fromEntries(SUBMENU_ENTRIES.map(e => [e.key, new Set()]));
  const expectedTabNames = SUBMENU_ENTRIES.map(e => e.name);
  for (let i = 0; i < content.prefectures.length; i++) {
    const pref = content.prefectures[i];
    const view = pref.id === "okinawa" ? "okinawa" : "main";
    await visit(page, view, pref.id);
    if (i < content.prefectures.length - 1) {
      assert.ok(await profile.isVisible(), `Profile should open for ${pref.id}`);
    } else {
      // 47th stamp opens #album celebration with 「日本一周 制覇」 certificate + mascot + fanfare
      assert.ok(await dialog.isVisible(), "47th stamp must open Stamp rally celebration dialog");
      assert.ok(await dialog.getByText("日本一周 制覇", { exact: true }).isVisible(),
        "47/47 celebration must show 「日本一周 制覇」 certificate");
      assert.match(await dialog.innerText(), /47 \/ 47/);
      assert.match(await page.locator("#mascot").getByRole("status").innerText(), /47 \/ 47.*日本一周 制覇/);
      await dialog.getByRole("button", { name: "Back to map" }).click();
    }
    const headerText = await profile.innerText();
    for (const field of [pref.kanji, pref.kana, pref.romaji, pref.tagline]) {
      assert.ok(headerText.includes(field), `${pref.id} profile missing "${field}"`);
    }

    // Submenu US 1, 11, 12, 13: English-chrome tablist & ARIA wiring; fresh load opens on Attractions
    const tablist = profile.getByRole("tablist");
    assert.equal(await tablist.isVisible(), true, `${pref.id}: submenu tablist must be visible`);
    if (i === 0) {
      assert.equal(await tablist.getAttribute("aria-label"), "Profile categories");
      assert.equal(await tablist.getAttribute("aria-orientation"), "horizontal");
      const firstSelected = await tablist.getByRole("tab", { name: "Attractions" }).getAttribute("aria-selected");
      const firstTabindex = await tablist.getByRole("tab", { name: "Attractions" }).getAttribute("tabindex");
      assert.equal(firstSelected, "true", "Fresh load must default to Attractions");
      assert.equal(firstTabindex, "0", "Default active tab must have tabindex=0");
    }
    const tabs = tablist.getByRole("tab");
    assert.deepEqual(
      (await tabs.allInnerTexts()).map(t => t.trim()),
      expectedTabNames,
      `${pref.id}: expected 5 English-chrome submenu tabs`
    );

    const prefArt = new Set();
    for (const entry of SUBMENU_ENTRIES) {
      const tab = tablist.getByRole("tab", { name: entry.name, exact: true });
      if (entry.key !== "attractions") await tab.click();
      assert.equal(await tab.getAttribute("aria-selected"), "true", `${pref.id}/${entry.key}: tab must be selected`);
      assert.equal(await tab.getAttribute("tabindex"), "0", `${pref.id}/${entry.key}: active tab must have tabindex=0`);
      const panel = profile.getByRole("tabpanel");
      assert.equal(await panel.count(), 1, `${pref.id}/${entry.key}: expected single tabpanel`);
      assert.equal(await tab.getAttribute("aria-controls"), await panel.getAttribute("id"),
        `${pref.id}/${entry.key}: tab aria-controls must match active panel id`);
      assert.equal(await panel.getAttribute("aria-labelledby"), await tab.getAttribute("id"),
        `${pref.id}/${entry.key}: panel aria-labelledby must match active tab id`);
      assert.equal(await panel.getAttribute("tabindex"), "0",
        `${pref.id}/${entry.key}: active tabpanel must be focusable`);

      const svgHtml = await assertInlineSubmenuSvg(panel, `${pref.id}/${entry.key}`);
      seenArt[entry.key].add(svgHtml);
      prefArt.add(svgHtml);

      const panelText = await panel.innerText();
      const desc = entry.getDescription(pref);
      assert.ok(panelText.includes(desc), `${pref.id}/${entry.key}: missing description "${desc}"`);
      for (const item of entry.getItems(pref)) {
        assert.ok(panelText.includes(item), `${pref.id}/${entry.key}: missing "${item}"`);
      }
    }
    assert.equal(prefArt.size, SUBMENU_ENTRIES.length,
      `${pref.id}: all 5 submenu entries must render distinct inline SVG illustrations`);
    await tablist.getByRole("tab", { name: "Attractions", exact: true }).click();

    const pinCount = await page.locator(".map [data-city]").count();
    assert.equal(pinCount, pref.cities.length, `${pref.id} city marker count mismatch`);
    const fillColors = await page.locator(".map [data-city]").evaluateAll(
      els => new Set(els.map(el => getComputedStyle(el).fill)).size
    );
    assert.equal(fillColors, 2, `${pref.id} capital marker must be visually distinct from popular city markers`);
    totalCitiesVerified += pref.cities.length;
    await reset.click();
  }
  assert.equal(totalCitiesVerified, 155, "All 155 cities across 47 prefectures must be verified");
  for (const entry of SUBMENU_ENTRIES) {
    assert.equal(seenArt[entry.key].size, content.prefectures.length,
      `${entry.key}: expected 47 distinct inline SVG illustrations across prefectures`);
  }

  // Submenu US 6, 7, 13, 14: keyboard nav, roving tabindex, visible focus, reduced motion, selection persistence
  await visit(page, "main", "hokkaido");
  const motionDurations = await profile.evaluate(() =>
    [...document.querySelectorAll(".submenu-tab, .submenu-panel")].map(el => ({
      sel: el.id || el.className,
      transition: getComputedStyle(el).transitionDuration,
      animation: getComputedStyle(el).animationDuration,
    }))
  );
  for (const d of motionDurations) {
    assert.ok(d.transition.split(",").every(v => parseFloat(v) === 0),
      `Reduced motion: expected 0s transitionDuration for ${d.sel}, got ${d.transition}`);
    assert.ok(d.animation.split(",").every(v => parseFloat(v) === 0),
      `Reduced motion: expected 0s animationDuration for ${d.sel}, got ${d.animation}`);
  }

  const readSubmenuState = () => profile.evaluate(() => {
    const active = document.activeElement;
    const tabs = [...document.querySelectorAll('[role="tab"]')].map(el => ({
      key: el.dataset.submenuTab,
      selected: el.getAttribute("aria-selected"),
      tabindex: el.getAttribute("tabindex"),
    }));
    const panel = document.querySelector('[role="tabpanel"]');
    const style = active ? getComputedStyle(active) : null;
    return {
      focusedKey: active?.dataset?.submenuTab || null,
      focusedRole: active?.getAttribute("role") || null,
      focusVisible: active ? active.matches(":focus-visible") : false,
      outlineStyle: style?.outlineStyle || "none",
      outlineWidth: parseFloat(style?.outlineWidth || "0") || 0,
      tabs,
      panelLabelledBy: panel?.getAttribute("aria-labelledby") || null,
      panelText: panel?.innerText || "",
    };
  });

  await profile.getByRole("tab", { name: "Attractions", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  let subState = await readSubmenuState();
  assert.equal(subState.focusedKey, "specialties", "ArrowRight must move focus to Specialties");
  assert.equal(subState.focusVisible, true, "Focused submenu tab must match :focus-visible");
  assert.ok(subState.outlineStyle !== "none" && subState.outlineWidth >= 2, "Focused tab must show visible outline");
  assert.equal(subState.tabs.find(t => t.key === "specialties").tabindex, "0");
  assert.equal(subState.tabs.find(t => t.key === "attractions").selected, "true",
    "ArrowRight must use manual activation without changing active selection");

  await page.keyboard.press("End");
  subState = await readSubmenuState();
  assert.equal(subState.focusedKey, "naturalResources", "End must jump focus to last tab");
  await page.keyboard.press("Enter");
  subState = await readSubmenuState();
  assert.equal(subState.panelLabelledBy, "tab-naturalResources", "Enter must activate Natural resources");
  assert.equal(subState.tabs.find(t => t.key === "naturalResources").selected, "true");

  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press(" ");
  subState = await readSubmenuState();
  assert.equal(subState.panelLabelledBy, "tab-landscapes", "Space must activate Landscapes");
  assert.equal(subState.tabs.find(t => t.key === "landscapes").selected, "true");

  await page.keyboard.press("Tab");
  subState = await readSubmenuState();
  assert.equal(subState.focusedRole, "tabpanel", "Tab from tablist must focus active tabpanel");
  assert.equal(subState.focusVisible, true, "Focused tabpanel must match :focus-visible");

  // Persistence across prefectures (keyboard switch, inset click, city card round-trip, Escape close/reopen)
  const hokkaidoLandscapesText = subState.panelText;
  const aomori = content.prefectures.find(p => p.id === "aomori");
  await page.getByLabel("青森県", { exact: true }).focus();
  await page.keyboard.press("Enter");
  subState = await readSubmenuState();
  assert.equal(subState.panelLabelledBy, "tab-landscapes", "Selected submenu tab must persist across prefectures");
  assert.notEqual(subState.panelText, hokkaidoLandscapesText, "Panel content must update for青森県");
  assert.ok(subState.panelText.includes(aomori.landscapes.description));

  await visit(page, "okinawa", "okinawa");
  const okinawa = content.prefectures.find(p => p.id === "okinawa");
  subState = await readSubmenuState();
  assert.equal(subState.panelLabelledBy, "tab-landscapes", "Selected submenu tab must persist on inset prefecture");
  assert.ok(subState.panelText.includes(okinawa.landscapes.description));

  await page.locator('#okinawa [data-city="naha"]').click();
  assert.equal(await profile.getByRole("tablist").count(), 0, "City card must not render submenu");
  await profile.getByRole("button", { name: "Back to profile" }).click();
  assert.equal((await readSubmenuState()).panelLabelledBy, "tab-landscapes",
    "Selected submenu tab must persist after returning from city card");

  await page.keyboard.press("Escape");
  assert.ok(await profile.isHidden());
  await visit(page, "main", "hokkaido");
  assert.equal((await readSubmenuState()).panelLabelledBy, "tab-landscapes",
    "Selected submenu tab must persist after closing and reopening profile");
  await reset.click();

  // Stories 27, 29, 30, 31, 32: Full integrated 旅の達人 Quiz round + mascot + SFX + best score persistence
  const quizBtn = page.getByRole("button", { name: /旅の達人/ });
  await quizBtn.click();
  assert.ok(await dialog.isVisible());

  const typesSeen = new Set();
  const mask = [true, false, true, true, true, false, true, true, true, true]; // 8 / 10
  for (let i = 0; i < 10; i++) {
    const choices = dialog.locator(".quiz-choices button");
    assert.equal(await choices.count(), 4);
    const labels = [];
    for (let c = 0; c < 4; c++) labels.push((await choices.nth(c).locator("[lang='ja']").innerText()).trim());
    assert.equal(new Set(labels).size, 4);

    let answerPref;
    if (await dialog.locator("svg[role='img']").count()) {
      typesSeen.add("outline");
      const d = await dialog.locator("svg[role='img'] path").first().getAttribute("d");
      answerPref = prefByOutlinePath.get(d);
    } else {
      const badge = (await dialog.locator(".quiz-badge").innerText()).trim();
      const clue = (await dialog.locator(".quiz-clue").innerText()).trim();
      if (/capital/i.test(badge)) {
        typesSeen.add("capital");
        answerPref = prefByCapital.get(clue);
      } else {
        typesSeen.add("specialty");
        assert.ok(!AMBIGUOUS_FOODS.has(clue));
        answerPref = prefsByFood.get(clue)[0];
      }
    }
    assert.ok(answerPref, `Unable to resolve question ${i + 1}`);
    const ansIdx = labels.indexOf(answerPref.kanji);
    assert.ok(ansIdx >= 0);

    const tonesBefore = await page.evaluate(() => window.__audioLog.tones);
    const pickIdx = mask[i] ? ansIdx : (ansIdx + 1) % 4;
    await choices.nth(pickIdx).click();
    assert.ok((await page.evaluate(() => window.__audioLog.tones)) > tonesBefore,
      `Quiz answer ${i + 1} should trigger WebAudio SFX`);
    const quizMascot = dialog.locator("#quizMascot");
    assert.ok(await quizMascot.isVisible(), "Quiz mascot Koharu should be visible inside quiz modal");
    assert.deepEqual(await visibleFaces(quizMascot), [mask[i] ? "happy" : "oops"],
      "Quiz mascot SVG face should visibly reflect right/wrong answer");
    assert.ok((await quizMascot.getByRole("status").innerText()).includes(answerPref.kanji),
      "Quiz mascot bubble should name the prefecture");

    const nextBtn = dialog.getByRole("button", { name: i < 9 ? /Next/i : /result|finish/i });
    await nextBtn.click();
  }
  assert.deepEqual([...typesSeen].sort(), ["capital", "outline", "specialty"]);
  const endText = await dialog.innerText();
  assert.match(endText, /8\s*\/\s*10/);
  assert.match(endText, /Best score:\s*8\s*\/\s*10/i);
  assert.match(endText, /New best/i);
  const quizMascot = dialog.locator("#quizMascot");
  assert.deepEqual(await visibleFaces(quizMascot), ["excited"]);
  assert.deepEqual(await visibleFaces(page.locator("#mascot")), ["excited"]);
  assert.match(await quizMascot.getByRole("status").innerText(), /8 \/ 10/);
  assert.match(await page.locator("#mascot").getByRole("status").innerText(), /8 \/ 10/);

  await dialog.getByRole("button", { name: "Back to map" }).click();
  await page.reload();
  await quizBtn.click();
  assert.match(await dialog.innerText(), /Best:\s*8\s*\/\s*10/i, "Quiz best score must persist across reload");
  await dialog.getByRole("button", { name: "Back to map" }).click();

  assert.deepEqual(errors, [], `Tour/insets/quiz errors: ${errors.join("; ")}`);
  await page.close();
}

async function verifyKeyboardTouchAndResponsive(browser) {
  // Stories 11, 33, 34: Keyboard navigation + Touch pinch/drag + Phone bottom sheet
  const context = await browser.newContext({
    offline: true,
    reducedMotion: "reduce",
    hasTouch: true,
    viewport: { width: 390, height: 844 }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(3000);
  const errors = [];
  attachGuards(page, errors);
  await page.goto(INDEX_URL);
  const cdp = await context.newCDPSession(page);

  // Story 34: Phone layout has zero horizontal overflow & zero overlap among UI chrome
  const phoneLayout = await page.evaluate(() => {
    const rect = s => document.querySelector(s).getBoundingClientRect();
    const overlap = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const legend = rect("#legend"), nav = rect("nav"), mascot = rect("#mascot"), oki = rect(".inset:not(#bonin)"), bonin = rect("#bonin");
    return {
      docOverflow: document.documentElement.scrollWidth > window.innerWidth,
      headerOverflow: document.querySelector("header").scrollWidth > Math.ceil(rect("header").width),
      anyOverlap: overlap(legend, nav) || overlap(legend, mascot) || overlap(mascot, oki) || overlap(mascot, bonin) || overlap(oki, bonin)
    };
  });
  assert.equal(phoneLayout.docOverflow, false, "Phone viewport must not overflow horizontally");
  assert.equal(phoneLayout.headerOverflow, false, "Phone header must not overflow horizontally");
  assert.equal(phoneLayout.anyOverlap, false, "Phone HUD/legend/insets/mascot must not overlap");

  // Story 11: Touch pinch-zoom on phone
  const hokkaido = page.getByLabel("北海道", { exact: true });
  const beforePinch = await hokkaido.boundingBox();
  const [mx, my] = await point(hokkaido);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mx, y: my - 25, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: mx, y: my - 25, id: 1 }, { x: mx, y: my + 25, id: 2 }] });
  for (const half of [45, 70, 95]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: mx, y: my - half, id: 1 }, { x: mx, y: my + half, id: 2 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [{ x: mx, y: my - 95, id: 1 }, { x: mx, y: my + 95, id: 2 }] });
  assert.ok((await hokkaido.boundingBox()).width > beforePinch.width * 1.8, "Pinch-out must zoom in");

  // Story 33 & 34 + Submenu US 8: Keyboard 0 resets, Tab/Enter selects, bottom sheet opens at peek & expands with submenu
  await page.keyboard.press("0");
  await hokkaido.focus();
  await page.keyboard.press("Enter");
  const profile = page.locator("#profile");
  assert.ok(await profile.isVisible());
  const peek = await profile.boundingBox();
  assert.ok(peek.y >= 470 && peek.y <= 495, `Expected phone bottom sheet peek at ~57dvh, got y=${peek.y}`);
  const hokkaidoData = content.prefectures.find(p => p.id === "hokkaido");
  assert.equal(await profile.getByRole("tab", { name: "Attractions", exact: true }).getAttribute("aria-selected"), "true");
  assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false,
    "Phone bottom sheet must not overflow horizontally on initial submenu view");
  await profile.getByRole("tab", { name: "Specialties", exact: true }).tap();
  assert.equal(await profile.getByRole("tab", { name: "Specialties", exact: true }).getAttribute("aria-selected"), "true");
  assert.ok((await profile.getByRole("tabpanel").innerText()).includes(hokkaidoData.entryDescriptions.specialties));
  assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false,
    "Phone bottom sheet must not overflow horizontally after tapping submenu tab");

  const handle = profile.getByRole("button", { name: /profile sheet/i });
  await handle.click();
  assert.ok((await profile.boundingBox()).y < 220, "Tapping bottom-sheet handle must expand it");
  await profile.getByRole("tab", { name: "Natural resources", exact: true }).tap();
  assert.equal(await profile.getByRole("tab", { name: "Natural resources", exact: true }).getAttribute("aria-selected"), "true");
  assert.ok((await profile.getByRole("tabpanel").innerText()).includes(hokkaidoData.naturalResources.description));
  assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false,
    "Expanded phone bottom sheet must not overflow horizontally with submenu");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false,
    "Phone document must not overflow horizontally with expanded submenu");
  await page.keyboard.press("Escape");
  assert.ok(await profile.isHidden(), "Escape must close profile and reset view");

  // Story 33: + / - / 0 zoom keys
  const baseW = (await hokkaido.boundingBox()).width;
  await page.keyboard.press("+");
  assert.ok((await hokkaido.boundingBox()).width > baseW * 1.3, "+ key must zoom in");
  await page.keyboard.press("-");
  assert.ok(Math.abs((await hokkaido.boundingBox()).width - baseW) < 1.5, "- key must zoom out");

  assert.deepEqual(errors, [], `Keyboard/touch/responsive errors: ${errors.join("; ")}`);
  await context.close();
}

(async () => {
  const bytes = verifyStaticDeliverable();
  verifyValidatorContract();
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await verifyCoreMapFxAndAudio(browser);
    await verifyFull47TourInsetsAndQuiz(browser);
    await verifyKeyboardTouchAndResponsive(browser);
    console.log(`verify-all: PASS (36/36 spec + 16/16 submenu user stories verified, ${bytes} bytes)`);
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
