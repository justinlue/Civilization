const {visit} = require("./pointer.cjs");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");
const {prefectures} = require("./content.json");
const {SUBMENU_ENTRIES, assertInlineSubmenuSvg} = require("./submenu-test-helpers.cjs");

async function checkLinks(profile, record, inherited = []) {
  const links = await profile.locator("a").evaluateAll(nodes => nodes.map(a => ({
    text:a.textContent, href:a.href, target:a.target, rel:a.rel,
    title:a.title, label:a.getAttribute("aria-label"),
    onControl:!!a.closest("button,[role=tab]")
  })));
  for (const {text,href,target,rel,title,label,onControl} of links) {
    assert.ok(record.lookupTerms.includes(text) || inherited.includes(text), record.id + ": " + text);
    assert.equal(onControl, false);
    assert.equal(href, "https://www.google.com/search?q=" + encodeURIComponent(text));
    assert.equal(target, "_blank");
    assert.equal(rel, "noopener noreferrer");
    assert.ok(title.includes("Google") && title.includes(text));
    assert.equal(label, title);
    assert.ok(!["味噌ラーメン","りんご","お茶","たこ焼き","海鮮","温泉","新幹線","・"].includes(text));
  }
  return links.map(link => link.text);
}

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({offline:true,hasTouch:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(1500);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await page.clock.install();
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    const assertCopy = require("./copy.cjs");
    const profile = page.locator("#profile");
    const reset = page.getByRole("button",{name:"Reset view"});
    const back = page.getByRole("button",{name:"Back to map"});
    const seenArt = Object.fromEntries(SUBMENU_ENTRIES.map(t => [t.key, new Set()]));

    for (const pref of prefectures) {
      const view = pref.id==="okinawa" ? "okinawa" : "main";
      await visit(page,view,pref.id);
      if (await back.isVisible()) await back.click();

      if (pref === prefectures[0]) {
        await assertCopy(page.locator("#mascot .say"));
        assert.equal(await page.locator("path[data-id]").first().evaluate(el => getComputedStyle(el).userSelect), "none");
        for (const selector of [".tagline",".landmark-pill span",".submenu-desc",".submenu-content"]) {
          await assertCopy(profile.locator(selector));
        }
        assert.equal(await profile.getByRole("tab").first().evaluate(el => getComputedStyle(el).userSelect), "none");
      }

      // Default header and cities remain visible
      const initialText = await profile.innerText();
      for (const field of [pref.kanji,pref.romaji,pref.tagline,...pref.cities.map(c=>c.kanji)]) {
        assert.ok(initialText.includes(field), `${pref.id}: missing ${field}`);
      }
      assert.ok(initialText.includes("Popular cities"), `${pref.id}: Popular cities should stay visible`);

      // Submenu structure & default Attractions entry
      const tablist = profile.getByRole("tablist");
      assert.equal(await tablist.isVisible(), true, `${pref.id}: submenu tablist should be visible`);
      const tabs = tablist.getByRole("tab");
      assert.equal(await tabs.count(), SUBMENU_ENTRIES.length, `${pref.id}: expected ${SUBMENU_ENTRIES.length} submenu tabs`);
      assert.equal(await tablist.getByRole("tab",{name:"Attractions"}).getAttribute("aria-selected"), "true",
        `${pref.id}: should default to Attractions tab`);

      // Verify each entry switches cleanly and shows SVG + description + existing content
      const prefArt = new Set();
      const linked = new Set();
      for (const tabSpec of SUBMENU_ENTRIES) {
        const tab = tablist.getByRole("tab",{name:tabSpec.name});
        if (tabSpec.key !== "attractions") await tab.click();
        assert.equal(await tab.getAttribute("aria-selected"), "true",
          `${pref.id}: ${tabSpec.name} tab should be selected`);
        const panel = profile.getByRole("tabpanel");
        assert.equal(await panel.count(), 1, `${pref.id}: exactly one tabpanel should render`);
        const panelId = await panel.getAttribute("id");
        assert.equal(await tab.getAttribute("aria-controls"), panelId,
          `${pref.id}: tab aria-controls should match active tabpanel id`);
        assert.equal(await panel.getAttribute("aria-labelledby"), await tab.getAttribute("id"),
          `${pref.id}: tabpanel aria-labelledby should match active tab id`);

        const svgHtml = await assertInlineSubmenuSvg(panel, `${pref.id}/${tabSpec.key}`, tabSpec.key);
        const motif = await panel.locator("svg [data-motif]").getAttribute("data-motif");
        assert.ok(motif && motif.length > 0, `${pref.id}/${tabSpec.key}: SVG must include a per-prefecture motif`);
        seenArt[tabSpec.key].add(svgHtml);
        prefArt.add(svgHtml);

        const links = await checkLinks(profile, pref);
        links.forEach(term => linked.add(term));
        if (pref.id === "aomori" && tabSpec.key === "specialties") {
          assert.ok(links.includes("津軽海峡"));
          assert.ok(!links.includes("りんご"));
        }
        if (pref.id === "hokkaido") {
          const expected = {
            attractions:["大通公園","札幌時計台","函館山","旭山動物園"],
            specialties:["夕張メロン"],
            transport:["本州","新千歳空港","北海道新幹線","新函館北斗","札幌","JR"],
            landscapes:["美瑛の丘","釧路湿原","知床連山"],
            naturalResources:["オホーツク海","太平洋","北海道"],
            universities:["北海道大学","小樽商科大学","室蘭工業大学"]
          };
          assert.deepEqual(await panel.locator("a").allTextContents(), expected[tabSpec.key]);
          if (tabSpec.key === "attractions") {
            assert.deepEqual(await profile.locator(".landmark-pill a").allTextContents(),
              ["札幌時計台","Sapporo Clock Tower"]);
            assert.equal(await panel.locator("a").first().evaluate(a=>a.nextSibling.data), "・");
          }
        }
        const panelText = await panel.innerText();
        const desc = tabSpec.getDescription(pref);
        assert.ok(panelText.includes(desc), `${pref.id}/${tabSpec.key}: missing entry description`);
        for (const item of tabSpec.getItems(pref)) {
          assert.ok(panelText.includes(item), `${pref.id}/${tabSpec.key}: missing ${item}`);
        }
      }
      assert.deepEqual(linked, new Set(pref.lookupTerms), pref.id);
      assert.equal(prefArt.size, SUBMENU_ENTRIES.length,
        `${pref.id}: each submenu entry should have a distinct illustration`);

      // Switch back to Attractions before testing city cards
      await tablist.getByRole("tab",{name:"Attractions"}).click();

      // City markers & compact city cards (no submenu)
      assert.equal(await page.locator(".map [data-city]").count(),pref.cities.length);
      const markers = await page.locator(".map [data-city]").evaluateAll(nodes=>nodes.map(node=>{
        const {x,y} = node.getBoundingClientRect();
        return {x,y,color:getComputedStyle(node).fill};
      }));
      assert.equal(new Set(markers.map(m=>m.color)).size,2);
      markers.forEach((a,i)=>markers.slice(i+1).forEach(b=>{
        assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=24,pref.kanji+" markers overlap");
      }));
      for (const city of pref.cities) {
        const marker = page.locator("#"+city.view+" [data-city="+city.id+"]");
        await marker.click();
        assert.equal(await profile.getByRole("tablist").count(), 0,
          `${pref.id}/${city.id}: city card must stay compact without submenu`);
        if (pref === prefectures[0] && city === pref.cities[0]) await assertCopy(profile.locator("p").first());
        const links = await checkLinks(profile, city, pref.lookupTerms);
        assert.ok(city.lookupTerms.every(term => links.includes(term)), city.id);
        if (city.id === "aomori") assert.ok(links.includes("青森空港"));
        if (city.id === "himeji") assert.equal(links.filter(t => t === "姫路城").length, 2);
        if (pref.id === "hokkaido") {
          assert.deepEqual(links.sort(), [...city.lookupTerms].sort());
          if (city.id === "sapporo") {
            const link = profile.locator("a").first();
            const url = "https://www.google.com/search?q=" + encodeURIComponent("札幌");
            assert.equal(await link.getAttribute("href"), url);
            assert.equal(await link.getAttribute("target"), "_blank");
            assert.equal(await link.getAttribute("rel"), "noopener noreferrer");
            await page.context().route(url, route=>route.fulfill({body:"offline"}));
            for (const activate of [()=>link.press("Enter"), ()=>link.tap()]) {
              const [popup] = await Promise.all([page.waitForEvent("popup"), activate()]);
              assert.equal(popup.url(), url);
              await popup.close();
              assert.ok(await link.isVisible());
            }
          }
        }
        const card = await profile.innerText();
        for (const field of [city.kanji,city.romaji,...city.spots,...city.foods,city.access]) {
          assert.ok(card.includes(field),field);
        }
        await profile.getByRole("button",{name:"Back to profile"}).click();
        assert.ok((await profile.innerText()).includes(pref.tagline));
        assert.equal(await profile.getByRole("tablist").isVisible(), true,
          `${pref.id}: returning from city card should restore submenu`);
      }
      await reset.click();
    }

    // Every prefecture x entry should have a distinct SVG illustration
    for (const tabSpec of SUBMENU_ENTRIES) {
      assert.equal(seenArt[tabSpec.key].size, prefectures.length,
        `${tabSpec.key}: expected 47 distinct prefecture illustrations`);
    }

    // Desktop & phone layout checks: markers unobstructed + no submenu horizontal overflow
    for (const [width,height] of [[1024,768],[390,844]]) {
      await page.setViewportSize({width,height});
      const places = await page.locator("path[data-id]").evaluateAll(paths=>
        paths.map(el=>[el.ownerSVGElement.id,el.dataset.id]));
      for (const [view,id] of places) {
        await visit(page,view,id);
        const covered = await page.locator("[data-city]").evaluateAll(markers=>markers.filter(marker=>{
          const {x,y,width,height} = marker.getBoundingClientRect();
          return document.elementFromPoint(x+width/2,y+height/2)!==marker;
        }).map(marker=>{
          const {x,y,width,height} = marker.getBoundingClientRect();
          const top = document.elementFromPoint(x+width/2,y+height/2);
          return `${marker.dataset.city}@${width.toFixed(0)}x${height.toFixed(0)}(${Math.round(x)},${Math.round(y)}):${top?top.tagName+'#'+top.id+'.'+top.getAttribute('class'):'null'}`;
        }));
        assert.deepEqual(covered,[],`${id}@${width}x${height}`);
        const overflow = await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1);
        assert.equal(overflow, false, `${id} at ${width}x${height}: profile should not overflow horizontally`);
        await reset.click();
      }
      // Verify phone bottom sheet works with submenu switching in peek and expanded states
      if (width === 390) {
        await visit(page, "main", "hokkaido");
        const handle = profile.getByRole("button", {name:/profile sheet/i});
        assert.equal(await handle.isVisible(), true);
        await profile.getByRole("tab", {name:"Specialties"}).click();
        assert.equal(await profile.getByRole("tab", {name:"Specialties"}).getAttribute("aria-selected"), "true");
        assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
        await handle.click();
        assert.equal(await handle.getAttribute("aria-expanded"), "true");
        await profile.getByRole("tab", {name:"Transport"}).click();
        assert.equal(await profile.getByRole("tab", {name:"Transport"}).getAttribute("aria-selected"), "true");
        assert.equal(await profile.getByRole("tabpanel").isVisible(), true);
        assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
        await profile.getByRole("tab", {name:"Natural resources"}).click();
        assert.equal(await profile.getByRole("tab", {name:"Natural resources"}).getAttribute("aria-selected"), "true");
        assert.equal(await profile.getByRole("tabpanel").isVisible(), true);
        assert.equal(await profile.evaluate(el => el.scrollWidth > el.clientWidth + 1), false);
        await reset.click();
      }
    }

    assert.deepEqual(errors, [], `Unexpected runtime or network errors: ${errors.join(", ")}`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
