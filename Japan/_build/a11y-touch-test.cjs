const {chromium} = require("playwright");
const {point} = require("./pointer.cjs");
const {prefectures} = require("./content.json");
const {readSubmenuState, assertReducedMotionDurations} = require("./submenu-test-helpers.cjs");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

async function checkLookup(page, touch) {
  const profile = page.locator("#profile");
  const panel = profile.getByRole("tabpanel");
  const link = panel.getByRole("link").first();
  const term = await link.innerText();
  const name = "「" + term + "」のGoogle検索を新しいタブで開く";
  assert.equal(await link.getAttribute("title"), name);
  assert.ok(await link.and(panel.getByRole("link",{name,exact:true})).isVisible());
  if (!touch) {
    await page.keyboard.press("Tab");
    assert.ok(await link.evaluate(el => {
      const style = getComputedStyle(el);
      return el.matches(":focus-visible") && style.outlineStyle !== "none" &&
        parseFloat(style.outlineWidth) >= 2 && !el.getAnimations().length;
    }), "Tab should visibly focus the first Lookup link without motion");
  }

  const state = async () => ({
    selected: await page.locator("path[data-id][aria-pressed=true]").getAttribute("data-id"),
    stamps: await page.locator("#rally span").innerText(),
    tab: await profile.getByRole("tab",{selected:true}).innerText(),
    content: await profile.innerText()
  });
  const before = await state();
  const url = "https://www.google.com/search?q=" + encodeURIComponent(term);
  await page.context().route(url, route => route.fulfill({body:"offline"}), {times:1});
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    touch ? link.tap() : page.keyboard.press("Enter")
  ]);
  assert.equal(popup.url(), url);
  await popup.close();
  assert.deepEqual(await state(), before);
}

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

    assert.equal(await handle.evaluate(el => getComputedStyle(el).userSelect), "none");
    const title = mobileProfile.locator("h2");
    const box = await title.boundingBox();
    // Desktop Chrome emulation does not supply the OS selection menu.
    await title.evaluate(el => {
      el.addEventListener("touchstart", event => el.press = event, {once:true});
    });
    await dispatchTouch(cdp, "touchStart", [{x:box.x+12,y:box.y+box.height/2,id:7}]);
    await page.waitForTimeout(750);
    await dispatchTouch(cdp, "touchEnd", []);
    assert.ok(await title.evaluate(el => !el.press.defaultPrevented &&
      getComputedStyle(el).userSelect !== "none" && getComputedStyle(el).touchAction === "auto"),
      "Long press leaves native profile selection enabled");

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

    // Slice 7 (Ticket 12): Submenu ARIA tablist/tab/tabpanel semantics & visible focus
    const subPage = await browser.newPage({offline:true,reducedMotion:"reduce",viewport:{width:1280,height:800}});
    subPage.setDefaultTimeout(2000);
    subPage.on("pageerror", e => errors.push(e.message));
    subPage.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await subPage.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);

    const subHokkaido = subPage.getByLabel("北海道",{exact:true});
    await subHokkaido.focus();
    await subPage.keyboard.press("Enter");
    const subProfile = subPage.locator("#profile");
    assert.ok(await subProfile.isVisible());

    const tablist = subProfile.locator('.submenu-tabs[role="tablist"]');
    assert.equal(await tablist.count(), 1, "Profile must expose a single submenu tablist");
    assert.equal(await tablist.getAttribute("aria-label"), "Profile submenu");
    assert.equal(await tablist.getAttribute("aria-orientation"), "horizontal");

    const initMeta = await subProfile.evaluate(() => {
      const tabs = [...document.querySelectorAll('.submenu-tabs [role="tab"]')].map(el => ({
        id: el.id,
        key: el.dataset.submenuTab,
        type: el.getAttribute("type"),
        selected: el.getAttribute("aria-selected"),
        controls: el.getAttribute("aria-controls"),
        tabindex: el.getAttribute("tabindex"),
        label: (el.getAttribute("aria-label") || el.textContent || "").trim(),
      }));
      const panel = document.querySelector('.submenu-panel[role="tabpanel"]');
      const labelId = panel?.getAttribute("aria-labelledby");
      return {
        tabs,
        panel: panel ? {
          id: panel.id,
          labelledby: labelId,
          tabindex: panel.getAttribute("tabindex"),
          labelText: labelId ? (document.getElementById(labelId)?.textContent || "").trim() : "",
          contentText: panel.querySelector(".submenu-content")?.textContent?.trim() || "",
        } : null,
      };
    });
    assert.ok(initMeta.tabs.length >= 2, "Submenu must have multiple entries");
    assert.equal(initMeta.tabs[0].key, "attractions", "Fresh load must default to Attractions");
    assert.equal(initMeta.tabs[0].selected, "true");
    assert.equal(initMeta.tabs[0].tabindex, "0");
    assert.equal(initMeta.tabs[0].id, "tab-attractions");
    assert.equal(initMeta.tabs[0].controls, "panel-attractions");
    for (const [idx, t] of initMeta.tabs.entries()) {
      assert.equal(t.type, "button", `Tab ${t.key} must be type="button"`);
      assert.equal(t.id, `tab-${t.key}`);
      assert.equal(t.controls, `panel-${t.key}`);
      assert.ok(t.label.length > 0, `Tab ${t.key} must have an accessible name`);
      if (idx > 0) {
        assert.equal(t.selected, "false", `Inactive tab ${t.key} must have aria-selected="false"`);
        assert.equal(t.tabindex, "-1", `Inactive tab ${t.key} must have tabindex="-1"`);
      }
    }
    assert.ok(initMeta.panel, "Profile must expose a submenu tabpanel");
    assert.equal(initMeta.panel.id, initMeta.tabs[0].controls);
    assert.equal(initMeta.panel.labelledby, initMeta.tabs[0].id);
    assert.equal(initMeta.panel.tabindex, "0", "Active tabpanel must be focusable (tabindex=0)");
    assert.ok(initMeta.panel.labelText.length > 0, "Tabpanel must have accessible name via aria-labelledby");

    // Slice 8 (Ticket 12): Manual-activation keyboard navigation & roving tabindex
    const tabKeys = initMeta.tabs.map(t => t.key);
    const lastIdx = tabKeys.length - 1;
    const readTabState = () => readSubmenuState(subProfile);

    // Snapshot DOM element references to assert in-place tab updates preserve header/tabs/cities/listeners
    await subProfile.evaluate(() => {
      window.__profileDom = {
        header: document.querySelector("#profile h2"),
        tablist: document.querySelector("#profile .submenu-tabs"),
        tabs: [...document.querySelectorAll('#profile .submenu-tabs [role="tab"]')],
        cities: document.querySelector("#profile .cities"),
        panel: document.querySelector("#profile .submenu-panel"),
      };
    });

    await subProfile.locator(`[data-submenu-tab="${tabKeys[0]}"]`).focus();
    // ArrowRight moves focus & roving tabindex without changing active selection
    await subPage.keyboard.press("ArrowRight");
    let st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[1], "ArrowRight should move focus to next tab");
    assert.equal(st.focusStyle.matchesFocusVisible, true, "Focused tab must match :focus-visible");
    assert.ok(st.focusStyle.outlineStyle !== "none" && st.focusStyle.outlineWidth >= 2,
      `Focused tab must show visible outline, got ${JSON.stringify(st.focusStyle)}`);
    assert.deepEqual(st.tabs.map(t => t.tabindex), tabKeys.map((_, i) => i === 1 ? "0" : "-1"));
    assert.deepEqual(st.tabs.map(t => t.selected), tabKeys.map((_, i) => i === 0 ? "true" : "false"),
      "ArrowRight must NOT prematurely activate the focused tab");
    assert.equal(st.panelLabelledBy, `tab-${tabKeys[0]}`);

    // ArrowLeft wraps from index 0 to last tab
    await subPage.keyboard.press("ArrowLeft");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[0], "ArrowLeft should return to first tab");
    await subPage.keyboard.press("ArrowLeft");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[lastIdx], "ArrowLeft from first tab should wrap to last tab");
    assert.deepEqual(st.tabs.map(t => t.tabindex), tabKeys.map((_, i) => i === lastIdx ? "0" : "-1"));
    assert.deepEqual(st.tabs.map(t => t.selected), tabKeys.map((_, i) => i === 0 ? "true" : "false"));

    // Home jumps focus to first tab; End jumps focus to last tab without changing selection
    await subPage.keyboard.press("Home");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[0], "Home should move focus to first tab");
    await subPage.keyboard.press("End");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[lastIdx], "End should move focus to last tab");
    assert.equal(st.panelLabelledBy, `tab-${tabKeys[0]}`);

    // Tab leaves tablist -> focusout resets roving tabindex to active tab; panel receives visible focus
    await subPage.keyboard.press("Tab");
    st = await readTabState();
    assert.equal(st.focusedRole, "tabpanel", "Tab from submenu tablist should move focus to active tabpanel");
    assert.equal(st.focusStyle.matchesFocusVisible, true, "Focused tabpanel must match :focus-visible");
    assert.ok(st.focusStyle.outlineStyle !== "none" && st.focusStyle.outlineWidth >= 2,
      `Focused tabpanel must show visible outline, got ${JSON.stringify(st.focusStyle)}`);
    assert.deepEqual(st.tabs.map(t => t.tabindex), tabKeys.map((_, i) => i === 0 ? "0" : "-1"),
      "focusout from tablist must restore tabindex=0 to the active tab");

    await checkLookup(subPage, false);
    await subPage.keyboard.press("Shift+Tab");
    // Shift+Tab returns to active tab (index 0); ArrowRight + Enter activates tab 1
    await subPage.keyboard.press("Shift+Tab");
    assert.equal((await readTabState()).focusedKey, tabKeys[0]);
    await subPage.keyboard.press("ArrowRight");
    await subPage.keyboard.press("Enter");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[1], "Enter must keep focus on the newly selected tab");
    assert.equal(st.focusStyle.matchesFocusVisible, true, "Selected tab must retain :focus-visible after Enter");
    assert.deepEqual(st.tabs.map(t => t.selected), tabKeys.map((_, i) => i === 1 ? "true" : "false"));
    assert.deepEqual(st.tabs.map(t => t.tabindex), tabKeys.map((_, i) => i === 1 ? "0" : "-1"));
    assert.equal(st.panelId, `panel-${tabKeys[1]}`);
    assert.equal(st.panelLabelledBy, `tab-${tabKeys[1]}`);
    assert.notEqual(st.panelContent, initMeta.panel.contentText, "Activating tab 1 must change panel content");
    const domAfterEnter = await subProfile.evaluate(() => {
      const before = window.__profileDom;
      const tabsNow = [...document.querySelectorAll('#profile .submenu-tabs [role="tab"]')];
      return {
        sameHeader: before.header === document.querySelector("#profile h2"),
        sameTablist: before.tablist === document.querySelector("#profile .submenu-tabs"),
        sameCities: before.cities === document.querySelector("#profile .cities"),
        samePanel: before.panel === document.querySelector("#profile .submenu-panel"),
        sameTabs: before.tabs.length === tabsNow.length && before.tabs.every((t, i) => t === tabsNow[i]),
      };
    });
    assert.deepEqual(domAfterEnter, {
      sameHeader: true,
      sameTablist: true,
      sameCities: true,
      samePanel: true,
      sameTabs: true,
    }, "Switching submenu tabs via Enter must update in place without replacing header/tabs/cities/panel nodes");
    const tab1Content = st.panelContent;

    // ArrowRight + Space activates next tab (wraps dynamically if count === 2)
    const nextIdx = 2 % tabKeys.length;
    await subPage.keyboard.press("ArrowRight");
    await subPage.keyboard.press(" ");
    st = await readTabState();
    assert.equal(st.focusedKey, tabKeys[nextIdx], "Space must keep focus on the newly selected tab");
    assert.equal(st.focusStyle.matchesFocusVisible, true, "Selected tab must retain :focus-visible after Space");
    assert.deepEqual(st.tabs.map(t => t.selected), tabKeys.map((_, i) => i === nextIdx ? "true" : "false"));
    assert.deepEqual(st.tabs.map(t => t.tabindex), tabKeys.map((_, i) => i === nextIdx ? "0" : "-1"));
    assert.equal(st.panelId, `panel-${tabKeys[nextIdx]}`);
    assert.equal(st.panelLabelledBy, `tab-${tabKeys[nextIdx]}`);
    assert.notEqual(st.panelContent, tab1Content, "Activating next tab via Space must change panel content");

    // Slice 9 (Ticket 12): Reduced-motion durations & selection persistence across Prefectures
    await assertReducedMotionDurations(subProfile);

    // Select a non-default tab (last tab) and verify it persists everywhere (and updates in place)
    const persistedKey = tabKeys[lastIdx];
    await subProfile.locator(`[data-submenu-tab="${persistedKey}"]`).click();
    const domAfterClick = await subProfile.evaluate(() => {
      const before = window.__profileDom;
      const tabsNow = [...document.querySelectorAll('#profile .submenu-tabs [role="tab"]')];
      return {
        sameHeader: before.header === document.querySelector("#profile h2"),
        sameTablist: before.tablist === document.querySelector("#profile .submenu-tabs"),
        sameCities: before.cities === document.querySelector("#profile .cities"),
        samePanel: before.panel === document.querySelector("#profile .submenu-panel"),
        sameTabs: before.tabs.length === tabsNow.length && before.tabs.every((t, i) => t === tabsNow[i]),
      };
    });
    assert.deepEqual(domAfterClick, {
      sameHeader: true,
      sameTablist: true,
      sameCities: true,
      samePanel: true,
      sameTabs: true,
    }, "Switching submenu tabs via click must update in place without replacing header/tabs/cities/panel nodes");
    const hokkaidoPersistedContent = (await readTabState()).panelContent;

    // 1. Switch Prefecture via keyboard Enter on Aomori
    const subAomori = subPage.getByLabel("青森県",{exact:true});
    await subAomori.focus();
    await subPage.keyboard.press("Enter");
    st = await readTabState();
    assert.ok((await subProfile.innerText()).includes("青森県"));
    assert.equal(st.panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist across keyboard Prefecture change");
    assert.notEqual(st.panelContent, hokkaidoPersistedContent, "Panel content must update for new Prefecture");
    const aomoriPersistedContent = st.panelContent;

    // 2. Switch Prefecture via inset click on Okinawa
    const subOkinawa = subPage.locator('#okinawa path[data-id="okinawa"]');
    const [okX, okY] = await point(subOkinawa);
    await subPage.mouse.click(okX, okY);
    await subPage.waitForTimeout(320);
    st = await readTabState();
    assert.ok((await subProfile.innerText()).includes("沖縄県"));
    assert.equal(st.panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist across inset click");
    assert.notEqual(st.panelContent, aomoriPersistedContent, "Panel content must update for Okinawa");

    // 3. Visit a city card and return via Back to profile
    await subProfile.locator(".cities button").first().click();
    await subProfile.getByRole("button",{name:"Back to profile"}).click();
    st = await readTabState();
    assert.equal(st.panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist after Back to profile");

    // 4. Close via Escape (while focused on a submenu tab), ×, and Reset view -> reopen preserves selected tab
    await subProfile.locator(`[data-submenu-tab="${persistedKey}"]`).focus();
    await subPage.keyboard.press("Escape");
    assert.ok(await subProfile.isHidden(), "Escape from submenu tab must still close profile");
    await subHokkaido.focus();
    await subPage.keyboard.press("Enter");
    assert.equal((await readTabState()).panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist after Escape close");

    await subProfile.getByRole("button",{name:"Close profile"}).click();
    assert.ok(await subProfile.isHidden());
    await subAomori.focus();
    await subPage.keyboard.press("Enter");
    assert.equal((await readTabState()).panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist after × close");

    await subPage.getByRole("button",{name:"Reset view"}).click();
    assert.ok(await subProfile.isHidden());
    await subHokkaido.focus();
    await subPage.keyboard.press("Enter");
    assert.equal((await readTabState()).panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist after Reset view");

    // Verify map click also persists selected tab (click Kyoto or Osaka or Aomori? Use Miyagi/Iwate/Akita - safe mainland)
    await subPage.getByRole("button",{name:"Reset view"}).click();
    await subPage.waitForTimeout(50);
    await subHokkaido.focus();
    await subPage.keyboard.press("Enter");
    const [aoX, aoY] = await point(subAomori);
    await subPage.mouse.click(aoX, aoY);
    await subPage.waitForTimeout(320);
    assert.ok((await subProfile.innerText()).includes("青森県"));
    assert.equal((await readTabState()).panelLabelledBy, `tab-${persistedKey}`, "Selected tab must persist across map click");

    await subPage.close();

    // Slice 10 (Ticket 12): Touch tap submenu inside 390x844 phone bottom sheet (peek & expanded)
    await page.getByRole("button",{name:"Reset view"}).click();
    await hokkaido.focus();
    await page.keyboard.press("Enter");
    assert.ok(await mobileProfile.isVisible());
    assert.equal(await handle.getAttribute("aria-expanded"), "false");

    const checkMobileSubmenu = async (expectedExpanded, label) => {
      const info = await mobileProfile.evaluate(() => {
        const prof = document.querySelector("#profile");
        const tabs = [...prof.querySelectorAll('[role="tab"]')].map(el => {
          const r = el.getBoundingClientRect();
          return {
            key: el.dataset.submenuTab,
            selected: el.getAttribute("aria-selected"),
            height: r.height,
            width: r.width,
            name: (el.getAttribute("aria-label") || el.textContent || "").trim(),
          };
        });
        const panel = prof.querySelector('[role="tabpanel"]');
        const labelId = panel?.getAttribute("aria-labelledby");
        return {
          docOverflow: document.documentElement.scrollWidth > window.innerWidth,
          profileOverflow: prof.scrollWidth > prof.clientWidth,
          tabs,
          panelLabelledBy: labelId,
          panelName: labelId ? (document.getElementById(labelId)?.textContent || "").trim() : "",
          panelContent: panel?.querySelector(".submenu-content")?.textContent?.trim() || "",
        };
      });
      assert.equal(info.docOverflow, false, `${label}: no horizontal document overflow at 390px`);
      assert.equal(info.profileOverflow, false, `${label}: no horizontal #profile overflow at 390px`);
      assert.ok(info.panelName.length > 0, `${label}: tabpanel must have accessible name`);
      for (const t of info.tabs) {
        assert.ok(t.name.length > 0, `${label}: tab ${t.key} must have accessible name`);
        assert.ok(t.height >= 36, `${label}: tab ${t.key} touch target height should be >= 36px, got ${t.height}`);
      }
      assert.equal(await handle.getAttribute("aria-expanded"), String(expectedExpanded),
        `${label}: sheet expanded state must stay ${expectedExpanded}`);
      return info;
    };

    const peekInfo0 = await checkMobileSubmenu(false, "mobile peek initial");
    const mobileKeys = peekInfo0.tabs.map(t => t.key);
    assert.equal(peekInfo0.panelLabelledBy, `tab-${mobileKeys[0]}`);

    // Touch-tap second tab in peek state
    await mobileProfile.locator(`[data-submenu-tab="${mobileKeys[1]}"]`).tap();
    const peekInfo1 = await checkMobileSubmenu(false, "mobile peek after tap");
    assert.equal(peekInfo1.panelLabelledBy, `tab-${mobileKeys[1]}`);
    assert.notEqual(peekInfo1.panelContent, peekInfo0.panelContent);

    // Expand bottom sheet and touch-tap last tab
    await handle.tap();
    assert.equal(await handle.getAttribute("aria-expanded"), "true");
    const lastMobileKey = mobileKeys[mobileKeys.length - 1];
    await mobileProfile.locator(`[data-submenu-tab="${lastMobileKey}"]`).tap();
    const expInfo = await checkMobileSubmenu(true, "mobile expanded after tap");
    assert.equal(expInfo.panelLabelledBy, `tab-${lastMobileKey}`);
    if (lastMobileKey !== mobileKeys[1]) {
      assert.notEqual(expInfo.panelContent, peekInfo1.panelContent);
    }

    await checkLookup(page, true);
    // Sheet handle drag-collapse still works cleanly after tapping submenu tabs
    hb = await handle.boundingBox();
    hx = hb.x + hb.width / 2; hy = hb.y + hb.height / 2;
    await dispatchTouch(cdp, "touchStart", [{x:hx,y:hy,id:21}]);
    for (const dy of [30, 60, 90]) {
      await dispatchTouch(cdp, "touchMove", [{x:hx,y:hy+dy,id:21}]);
    }
    await dispatchTouch(cdp, "touchEnd", [{x:hx,y:hy+90,id:21}]);
    assert.equal(await handle.getAttribute("aria-expanded"), "false",
      "Swipe down on sheet handle must still collapse sheet after submenu taps");
    assert.equal((await checkMobileSubmenu(false, "mobile collapsed after swipe")).panelLabelledBy,
      `tab-${lastMobileKey}`, "Selected tab must persist when sheet collapses");

    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
