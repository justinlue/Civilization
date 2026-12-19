const {chromium} = require("playwright");
const {point} = require("./pointer.cjs");
const outline = land => land.evaluate(el=>[getComputedStyle(el).stroke,getComputedStyle(el).strokeWidth]);
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({offline:true});
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("request", r => { if (!r.url().startsWith("file:")) errors.push(r.url()); });
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    assert.equal(await page.locator("#main path[data-id]").count(),46);
    assert.equal(await page.locator("#okinawa path[data-id]").count(),2);
    assert.equal(await page.locator("#ogasawara path[data-id]").count(),1);
    assert.equal(await page.locator("#legend li").count(),8);
    const hokkaido = page.getByLabel("北海道",{exact:true});
    const home = await hokkaido.boundingBox();
    const coords = await point(hokkaido);
    await page.mouse.dblclick(...coords);
    await page.waitForTimeout(500);
    assert.ok((await hokkaido.boundingBox()).width > home.width);
    assert.ok(await page.locator("#profile").isHidden());
    assert.match(await page.locator("#rally").innerText(),/0 \/ 47/);
    await page.getByRole("button",{name:"Reset view"}).click();
    await page.waitForTimeout(430);
    const before = await outline(hokkaido);
    await page.mouse.move(...coords);
    assert.notDeepEqual(await outline(hokkaido),before);
    await page.mouse.click(...coords);
    await page.waitForTimeout(750);
    assert.equal(await hokkaido.getAttribute("aria-pressed"),"true");
    assert.ok((await hokkaido.boundingBox()).width > home.width);
    const reset = async () => {
      await page.getByRole("button",{name:"Reset view"}).click({timeout:1500});
      await page.waitForTimeout(430);
    };
    await reset();
    const initial = await hokkaido.boundingBox();
    await page.getByRole("button",{name:"Zoom in"}).click();
    await page.waitForTimeout(420);
    assert.ok((await hokkaido.boundingBox()).width > initial.width);
    await page.getByRole("button",{name:"Zoom out"}).click();
    await page.waitForTimeout(420);
    assert.ok(Math.abs((await hokkaido.boundingBox()).width-initial.width)<1);
    await page.mouse.move(...coords);
    await page.mouse.wheel(0,-150);
    await page.waitForTimeout(180);
    const zoomed = await hokkaido.boundingBox();
    assert.ok(zoomed.width > initial.width);
    assert.ok(Math.abs((coords[0]-zoomed.x)/zoomed.width-(coords[0]-initial.x)/initial.width)<.01);
    await page.mouse.down();
    await page.mouse.move(coords[0]-60,coords[1]+40,{steps:6});
    await page.mouse.up();
    assert.ok(Math.abs((await hokkaido.boundingBox()).x-zoomed.x+60)<1);
    await page.mouse.dblclick(400,180);
    await page.waitForTimeout(430);
    assert.ok((await hokkaido.boundingBox()).width > zoomed.width);
    await reset();
    for (const [view,id] of [["okinawa","okinawa"],["okinawa","kagoshima"],["ogasawara","tokyo"]]) {
      const island = page.locator("#"+view+" path[data-id="+id+"]");
      const before = await outline(island);
      const coords = await point(island);
      await page.mouse.move(...coords);
      assert.notDeepEqual(await outline(island),before,id);
      await page.mouse.click(...coords);
      await page.locator("#"+view+" path[aria-pressed=true]").waitFor({timeout:1500});
      assert.equal(await island.getAttribute("aria-pressed"),"true");
      await reset();
    }
    await page.locator("#rally").evaluate(el=>{
      window.awards = 0;
      el.addEventListener("animationstart",()=>window.awards++);
    });
    const first = await point(page.getByLabel("青森県",{exact:true}));
    const second = await point(page.getByLabel("岩手県",{exact:true}));
    await page.mouse.click(...first);
    await page.mouse.click(...second);
    await page.waitForTimeout(750);
    assert.match(await page.locator("#rally").innerText(),/6 \/ 47/);
    assert.equal(await page.evaluate(()=>window.awards),2);
    await reset();
    assert.deepEqual(errors,[]);
    if (process.env.MAP_PREVIEW) await page.screenshot({path:process.env.MAP_PREVIEW});
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
