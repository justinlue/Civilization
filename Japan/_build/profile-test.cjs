const {visit} = require("./pointer.cjs");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");
const {prefectures} = require("./content.json");

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({offline:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(1500);
    await page.clock.install();
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    const profile = page.locator("#profile");
    const reset = page.getByRole("button",{name:"Reset view"});
    const back = page.getByRole("button",{name:"Back to map"});
    for (const pref of prefectures) {
      const view = pref.id==="okinawa" ? "okinawa" : "main";
      await visit(page,view,pref.id);
      if (await back.isVisible()) await back.click();
      const text = await profile.innerText();
      for (const field of [pref.kanji,pref.romaji,pref.tagline,...pref.spots,...pref.foods,pref.access,...pref.cities.map(c=>c.kanji)]) {
        assert.ok(text.includes(field),field);
      }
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
        const card = await profile.innerText();
        for (const field of [city.kanji,city.romaji,...city.spots,...city.foods,city.access]) {
          assert.ok(card.includes(field),field);
        }
        await profile.getByRole("button",{name:"Back to profile"}).click();
        assert.ok((await profile.innerText()).includes(pref.tagline));
      }
      await reset.click();
    }
    for (const [width,height] of [[1024,768],[390,844]]) {
      await page.setViewportSize({width,height});
      const places = await page.locator("path[data-id]").evaluateAll(paths=>
        paths.map(el=>[el.ownerSVGElement.id,el.dataset.id]));
      for (const [view,id] of places) {
        await visit(page,view,id);
        const covered = await page.locator("[data-city]").evaluateAll(markers=>markers.filter(marker=>{
          const {x,y,width,height} = marker.getBoundingClientRect();
          return document.elementFromPoint(x+width/2,y+height/2)!==marker;
        }).map(marker=>marker.dataset.city));
        assert.deepEqual(covered,[],id);
        await reset.click();
      }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
