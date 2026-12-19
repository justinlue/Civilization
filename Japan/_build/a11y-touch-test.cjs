const {chromium} = require("playwright");
const {point} = require("./pointer.cjs");
const {prefectures} = require("./content.json");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function dispatchTouch(cdp, type, touchPoints) {
  await cdp.send("Input.dispatchTouchEvent", {type, touchPoints});
}

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const context = await browser.newContext({
      offline:true,
      reducedMotion:"reduce",
      hasTouch:true,
      viewport:{width:390,height:844},
    });
    const page = await context.newPage();
    page.setDefaultTimeout(2000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    const cdp = await context.newCDPSession(page);

    // Slice 1: Touch one-finger drag and two-finger pinch-zoom
    const hokkaido = page.getByLabel("北海道",{exact:true});
    const beforeDrag = await hokkaido.boundingBox();
    const [sx, sy] = await point(hokkaido);
    // One-finger drag pan
    await dispatchTouch(cdp, "touchStart", [{x:sx,y:sy,id:1}]);
    for (const [dx,dy] of [[-15,10],[-35,25],[-60,40]]) {
      await dispatchTouch(cdp, "touchMove", [{x:sx+dx,y:sy+dy,id:1}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:sx-60,y:sy+40,id:1}]);
    await page.waitForTimeout(300);
    const afterDrag = await hokkaido.boundingBox();
    assert.ok(Math.abs((afterDrag.x - beforeDrag.x) - (-60)) < 12,
      `Expected touch drag dx ~ -60, got ${afterDrag.x - beforeDrag.x}`);
    assert.ok(Math.abs((afterDrag.y - beforeDrag.y) - 40) < 12,
      `Expected touch drag dy ~ 40, got ${afterDrag.y - beforeDrag.y}`);
    assert.ok(await page.locator("#profile").isHidden(), "Touch drag should not open profile");

    // Two-finger pinch-out (zoom in) vertically centered on Hokkaido
    await page.getByRole("button",{name:"Reset view"}).click();
    const beforePinch = await hokkaido.boundingBox();
    const [midX, midY] = await point(hokkaido);
    await dispatchTouch(cdp, "touchStart", [{x:midX,y:midY-30,id:1}]);
    await dispatchTouch(cdp, "touchStart", [{x:midX,y:midY-30,id:1},{x:midX,y:midY+30,id:2}]);
    for (const half of [45, 65, 90]) {
      await dispatchTouch(cdp, "touchMove", [{x:midX,y:midY-half,id:1},{x:midX,y:midY+half,id:2}]);
    }
    // Lift finger 2 first, move remaining finger 1 slightly, then lift finger 1 (must not jump or open profile)
    const afterSpread = await hokkaido.boundingBox();
    assert.ok(afterSpread.width > beforePinch.width * 1.8,
      `Expected pinch-out to enlarge width (>1.8x): before=${beforePinch.width}, after=${afterSpread.width}`);
    await dispatchTouch(cdp, "touchEnd", [{x:midX,y:midY+90,id:2}]);
    await dispatchTouch(cdp, "touchMove", [{x:midX,y:midY-92,id:1}]);
    const afterOneLift = await hokkaido.boundingBox();
    assert.ok(Math.abs(afterOneLift.y - afterSpread.y) < 10,
      `Lifting one finger should not jump pan: spreadY=${afterSpread.y}, afterLiftY=${afterOneLift.y}`);
    await dispatchTouch(cdp, "touchEnd", [{x:midX,y:midY-92,id:1}]);
    await page.waitForTimeout(300);
    assert.ok(await page.locator("#profile").isHidden(), "Pinch zoom should not open profile");

    // Two-finger pinch-in (zoom out)
    await dispatchTouch(cdp, "touchStart", [{x:midX,y:midY-90,id:1}]);
    await dispatchTouch(cdp, "touchStart", [{x:midX,y:midY-90,id:1},{x:midX,y:midY+90,id:2}]);
    for (const half of [65, 45, 30]) {
      await dispatchTouch(cdp, "touchMove", [{x:midX,y:midY-half,id:1},{x:midX,y:midY+half,id:2}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:midX,y:midY-30,id:1},{x:midX,y:midY+30,id:2}]);
    const afterPinchIn = await hokkaido.boundingBox();
    assert.ok(afterPinchIn.width < afterSpread.width * 0.6,
      `Expected pinch-in to shrink width: spread=${afterSpread.width}, afterIn=${afterPinchIn.width}`);

    // Slice 2: Keyboard Tab/Enter/Space through Prefectures and city markers + visible focus
    const desktop = await browser.newPage({offline:true,reducedMotion:"reduce",viewport:{width:1280,height:800}});
    desktop.setDefaultTimeout(2000);
    desktop.on("pageerror", e => errors.push(e.message));
    desktop.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await desktop.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);

    // Tab from the last header button (#mute) reaches a prefecture path[data-id]
    await desktop.locator("header button").last().focus();
    await desktop.keyboard.press("Tab");
    const firstFocused = await desktop.evaluate(() => {
      const el = document.activeElement;
      return {
        isPref: el.matches("path[data-id]"),
        id: el.dataset.id,
        role: el.getAttribute("role"),
        pressed: el.getAttribute("aria-pressed"),
        label: el.getAttribute("aria-label"),
        stroke: getComputedStyle(el).stroke,
        strokeWidth: getComputedStyle(el).strokeWidth,
      };
    });
    assert.equal(firstFocused.isPref, true, "Tab from last header button should reach first prefecture path");
    assert.equal(firstFocused.role, "button");
    assert.equal(firstFocused.pressed, "false");
    assert.ok(firstFocused.label && firstFocused.label.length > 0);
    // Visible focus indicator differs from unfocused prefecture
    const unfocusedStroke = await desktop.locator("#main path[data-id]").nth(1).evaluate(el => [
      getComputedStyle(el).stroke, getComputedStyle(el).strokeWidth
    ]);
    assert.notDeepEqual([firstFocused.stroke, firstFocused.strokeWidth], unfocusedStroke,
      "Keyboard-focused prefecture should show a visible focus indicator");

    // Enter selects focused prefecture and keeps focus cleanly for tabbing to city markers
    await desktop.keyboard.press("Enter");
    const profile = desktop.locator("#profile");
    assert.ok(await profile.isVisible(), "Enter on focused prefecture should open profile");
    assert.ok((await profile.innerText()).includes(firstFocused.label));
    assert.equal(await desktop.locator(`#main path[data-id="${firstFocused.id}"]`).getAttribute("aria-pressed"), "true");
    assert.equal(await desktop.evaluate(() => document.activeElement.dataset.id), firstFocused.id,
      "Focus should remain on the selected prefecture after Enter");

    // Next Tab reaches a city marker; Space opens city card
    await desktop.keyboard.press("Tab");
    const focusedCity = await desktop.evaluate(() => ({
      isCity: document.activeElement.matches("[data-city]"),
      label: document.activeElement.getAttribute("aria-label"),
    }));
    assert.equal(focusedCity.isCity, true, "Tab after selecting prefecture should reach its city marker");
    await desktop.keyboard.press(" ");
    assert.ok(await profile.getByRole("button",{name:"Back to profile"}).isVisible(),
      "Space on city marker should open city card");
    await desktop.keyboard.press("Enter");
    assert.ok((await profile.innerText()).includes("Popular cities"),
      "Enter on Back to profile should return to prefecture profile");

    // Space selects an inset prefecture (Okinawa) and Tab reaches its city marker
    const okinawa = desktop.locator("#okinawa path[data-id=okinawa]");
    await okinawa.focus();
    await desktop.keyboard.press(" ");
    assert.equal(await okinawa.getAttribute("aria-pressed"), "true");
    assert.ok((await profile.innerText()).includes("沖縄県"));
    await desktop.keyboard.press("Tab");
    assert.equal(await desktop.evaluate(() => document.activeElement.matches("#okinawa [data-city]")), true,
      "Tab after selecting Okinawa should reach its city marker");
    await desktop.keyboard.press("Enter");
    assert.ok(await profile.getByRole("button",{name:"Back to profile"}).isVisible());

    // Slice 3: Global keyboard shortcuts (+, =, -, 0, Escape) and dialog guard
    await desktop.keyboard.press("0");
    assert.ok(await profile.isHidden(), "0 key should reset view and close profile");
    const deskHokkaido = desktop.getByLabel("北海道",{exact:true});
    const homeBox = await deskHokkaido.boundingBox();
    await desktop.keyboard.press("+");
    const afterPlus = await deskHokkaido.boundingBox();
    assert.ok(afterPlus.width > homeBox.width * 1.3,
      `+ key should zoom in: home=${homeBox.width}, afterPlus=${afterPlus.width}`);
    await desktop.keyboard.press("-");
    const afterMinus = await deskHokkaido.boundingBox();
    assert.ok(Math.abs(afterMinus.width - homeBox.width) < 1,
      `- key should zoom out back to home: home=${homeBox.width}, afterMinus=${afterMinus.width}`);
    await desktop.keyboard.press("=");
    assert.ok((await deskHokkaido.boundingBox()).width > homeBox.width * 1.3, "= key should zoom in");
    await desktop.keyboard.press("0");
    assert.ok(Math.abs((await deskHokkaido.boundingBox()).width - homeBox.width) < 1,
      "0 key should reset zoom back to home");

    // Select Hokkaido so #profile is open, then open #album dialog
    await deskHokkaido.focus();
    await desktop.keyboard.press("Enter");
    assert.ok(await profile.isVisible());
    const zoomedBox = await deskHokkaido.boundingBox();
    await desktop.locator("#rally").click();
    const album = desktop.getByRole("dialog");
    assert.ok(await album.isVisible());
    // +, -, 0 must be ignored while a <dialog open> is active
    await desktop.keyboard.press("+");
    await desktop.keyboard.press("-");
    await desktop.keyboard.press("0");
    assert.ok(await profile.isVisible(), "0 key must be ignored when dialog is open");
    assert.ok(Math.abs((await deskHokkaido.boundingBox()).width - zoomedBox.width) < 1,
      "Zoom keys must be ignored when dialog is open");
    // Escape closes the dialog without closing #profile behind it
    await desktop.keyboard.press("Escape");
    assert.ok(await album.isHidden(), "Escape should close open dialog");
    assert.ok(await profile.isVisible(), "Closing dialog with Escape should not reset profile");
    // Escape with no dialog open closes #profile and resets view
    await desktop.keyboard.press("Escape");
    assert.ok(await profile.isHidden(), "Escape should close profile and reset view");
    assert.equal(await deskHokkaido.getAttribute("aria-pressed"), "false");

    // Slice 4: Phone-width responsive bottom sheet (390x844)
    await page.getByRole("button",{name:"Reset view"}).click();
    const layout390 = await page.evaluate(() => {
      const header = document.querySelector("header").getBoundingClientRect();
      const legend = document.querySelector("#legend").getBoundingClientRect();
      const nav = document.querySelector("nav").getBoundingClientRect();
      const overlap = !(legend.right <= nav.left || nav.right <= legend.left || legend.bottom <= nav.top || nav.bottom <= legend.top);
      return {
        docOverflow: document.documentElement.scrollWidth > window.innerWidth,
        headerOverflow: document.querySelector("header").scrollWidth > Math.ceil(header.width),
        legendNavOverlap: overlap,
      };
    });
    assert.equal(layout390.docOverflow, false, "No horizontal page overflow at 390px");
    assert.equal(layout390.headerOverflow, false, "Header should fit 390px without overflow");
    assert.equal(layout390.legendNavOverlap, false, "Legend and map controls should not overlap at 390px");

    // Open Hokkaido profile on phone viewport
    await hokkaido.focus();
    await page.keyboard.press("Enter");
    const mobileProfile = page.locator("#profile");
    assert.ok(await mobileProfile.isVisible());
    const peekBox = await mobileProfile.boundingBox();
    assert.ok(peekBox.y >= 470 && peekBox.y <= 495,
      `Default mobile sheet should sit at ~57dvh (481px), got y=${peekBox.y}`);
    assert.equal(Math.round(peekBox.width), 390);
    // City markers remain unobstructed in default peek state
    const coveredMarkers = await page.locator("[data-city]").evaluateAll(nodes => nodes.filter(m => {
      const {x,y,width,height} = m.getBoundingClientRect();
      return document.elementFromPoint(x+width/2,y+height/2)!==m;
    }).length);
    assert.equal(coveredMarkers, 0, "City markers must remain unobstructed above default bottom sheet");

    // Grabber handle expands and collapses bottom sheet
    const handle = mobileProfile.getByRole("button",{name:/profile sheet/i});
    assert.ok(await handle.isVisible(), "Mobile bottom sheet should show grabber handle");
    assert.equal(await handle.getAttribute("aria-expanded"), "false");
    await handle.click();
    assert.equal(await handle.getAttribute("aria-expanded"), "true");
    const expandedBox = await mobileProfile.boundingBox();
    assert.ok(expandedBox.y < 220, `Expanded mobile sheet should rise near 20dvh, got y=${expandedBox.y}`);

    // City card inside expanded sheet works and preserves sheet handle
    await mobileProfile.locator(".cities button").first().click();
    assert.ok(await mobileProfile.getByRole("button",{name:"Back to profile"}).isVisible());
    assert.equal(await handle.getAttribute("aria-expanded"), "true");
    await mobileProfile.getByRole("button",{name:"Back to profile"}).click();

    // Tap handle again collapses back to peek
    await handle.click();
    assert.equal(await handle.getAttribute("aria-expanded"), "false");
    const collapsedBox = await mobileProfile.boundingBox();
    assert.ok(collapsedBox.y >= 470 && collapsedBox.y <= 495,
      `Collapsed sheet should return to ~57dvh, got y=${collapsedBox.y}`);

    // Touch-swipe up on handle expands sheet
    let hb = await handle.boundingBox();
    let hx = hb.x + hb.width / 2, hy = hb.y + hb.height / 2;
    await dispatchTouch(cdp, "touchStart", [{x:hx,y:hy,id:10}]);
    for (const dy of [-25, -60, -100]) {
      await dispatchTouch(cdp, "touchMove", [{x:hx,y:hy+dy,id:10}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:hx,y:hy-100,id:10}]);
    assert.equal(await handle.getAttribute("aria-expanded"), "true", "Swipe up on handle should expand sheet");

    // Touch-swipe down from expanded collapses to peek
    hb = await handle.boundingBox();
    hx = hb.x + hb.width / 2; hy = hb.y + hb.height / 2;
    await dispatchTouch(cdp, "touchStart", [{x:hx,y:hy,id:11}]);
    for (const dy of [30, 60, 90]) {
      await dispatchTouch(cdp, "touchMove", [{x:hx,y:hy+dy,id:11}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:hx,y:hy+90,id:11}]);
    assert.equal(await handle.getAttribute("aria-expanded"), "false", "Swipe down from expanded should collapse to peek");
    assert.ok(await mobileProfile.isVisible());

    // Touch-swipe down from peek dismisses sheet
    hb = await handle.boundingBox();
    hx = hb.x + hb.width / 2; hy = hb.y + hb.height / 2;
    await dispatchTouch(cdp, "touchStart", [{x:hx,y:hy,id:12}]);
    for (const dy of [30, 65, 100]) {
      await dispatchTouch(cdp, "touchMove", [{x:hx,y:hy+dy,id:12}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:hx,y:hy+100,id:12}]);
    assert.ok(await mobileProfile.isHidden(), "Swipe down from peek should dismiss sheet");

    // On desktop, grabber handle stays hidden
    await deskHokkaido.focus();
    await desktop.keyboard.press("Enter");
    assert.ok(await profile.isVisible());
    assert.equal(await profile.locator(".sheet-handle").isVisible(), false,
      "Sheet handle should be hidden on desktop side panel");

    // Slice 5: Accessible names on interactive controls, landmarks, and map regions
    const byId = Object.fromEntries(prefectures.map(p => [p.id, p.kanji]));
    const a11yReport = await desktop.evaluate((expectedKanji) => {
      const nameOf = (el, includeText = true) => {
        const direct = el.getAttribute("aria-label");
        if (direct && direct.trim()) return direct.trim();
        const lb = el.getAttribute("aria-labelledby");
        if (lb) {
          const text = lb.split(/\s+/).map(id => document.getElementById(id)?.textContent || "").join(" ").trim();
          if (text) return text;
        }
        return includeText ? (el.textContent || "").trim() : "";
      };
      const unnamedControls = [...document.querySelectorAll("button,[role=button]")]
        .filter(el => !nameOf(el))
        .map(el => el.outerHTML.slice(0, 80));
      const badPrefectures = [...document.querySelectorAll("path[data-id]")].filter(el =>
        el.getAttribute("aria-label") !== expectedKanji[el.dataset.id] ||
        el.getAttribute("role") !== "button" ||
        el.getAttribute("tabindex") !== "0" ||
        !["true","false"].includes(el.getAttribute("aria-pressed"))
      ).map(el => el.dataset.id);
      const regions = ["#main","#okinawa","#ogasawara","#legend","#profile","nav",".inset","#bonin"].map(sel => {
        const el = document.querySelector(sel);
        return {sel, name: el ? nameOf(el, false) : ""};
      });
      const resetSvgHidden = document.querySelector("#reset svg")?.getAttribute("aria-hidden") === "true";
      return {unnamedControls, badPrefectures, regions, resetSvgHidden};
    }, byId);
    assert.deepEqual(a11yReport.unnamedControls, [], "All interactive controls must have accessible names");
    assert.deepEqual(a11yReport.badPrefectures, [], "All 49 prefecture paths must keep exact kanji aria-label and button semantics");
    for (const {sel, name} of a11yReport.regions) {
      assert.ok(name.length > 0, `Region ${sel} must have an accessible name`);
    }
    assert.equal(a11yReport.resetSvgHidden, true, "Decorative icon inside #reset should be aria-hidden");

    // Slice 6: Normal motion — city marker keyboard focus survives fly-to and + / - zoom
    const motionPage = await browser.newPage({offline:true,reducedMotion:"no-preference",viewport:{width:1280,height:800}});
    motionPage.setDefaultTimeout(2500);
    motionPage.on("pageerror", e => errors.push(e.message));
    motionPage.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await motionPage.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);

    const motionHokkaido = motionPage.getByLabel("北海道",{exact:true});
    await motionHokkaido.focus();
    await motionPage.keyboard.press("Enter");
    // Immediately Tab onto a city marker while the 360ms fly-to animation is still running
    await motionPage.keyboard.press("Tab");
    const targetCity = await motionPage.evaluate(() => document.activeElement?.dataset?.city || null);
    assert.ok(targetCity, "Tab immediately after Enter should focus a city marker during fly-to");
    await motionPage.waitForTimeout(450);
    assert.equal(
      await motionPage.evaluate(() => document.activeElement?.dataset?.city || null),
      targetCity,
      "Keyboard focus must remain on the city marker after fly-to finishes"
    );

    // Zoom in with '+' and verify focus stays on the city marker across animated redraws
    await motionPage.keyboard.press("+");
    await motionPage.waitForTimeout(450);
    assert.equal(
      await motionPage.evaluate(() => document.activeElement?.dataset?.city || null),
      targetCity,
      "Keyboard focus must remain on the city marker after '+' zoom"
    );

    // Zoom out with '-' and verify focus stays on the city marker across animated redraws
    await motionPage.keyboard.press("-");
    await motionPage.waitForTimeout(450);
    assert.equal(
      await motionPage.evaluate(() => document.activeElement?.dataset?.city || null),
      targetCity,
      "Keyboard focus must remain on the city marker after '-' zoom"
    );
    await motionPage.close();

    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
