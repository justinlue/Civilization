const {chromium} = require("playwright");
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
    await hokkaido.hover({position:{x:90,y:80},timeout:2000});
    assert.equal(await hokkaido.evaluate(el => getComputedStyle(el).stroke),"rgb(24, 61, 89)");
    await page.mouse.click(800,180);
    await page.waitForTimeout(650);
    assert.equal(await hokkaido.getAttribute("aria-pressed"),"true");
    assert.ok((await hokkaido.boundingBox()).width > 400);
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
    await page.mouse.move(800,180);
    await page.mouse.wheel(0,-150);
    await page.waitForTimeout(180);
    const zoomed = await hokkaido.boundingBox();
    assert.ok(zoomed.width > initial.width);
    assert.ok(Math.abs((800-zoomed.x)/zoomed.width-(800-initial.x)/initial.width)<.01);
    await page.mouse.down();
    await page.mouse.move(740,220,{steps:6});
    await page.mouse.up();
    assert.ok(Math.abs((await hokkaido.boundingBox()).x-zoomed.x+60)<1);
    await page.mouse.dblclick(400,180);
    await page.waitForTimeout(430);
    assert.ok((await hokkaido.boundingBox()).width > zoomed.width);
    await reset();
    for (const [view,id] of [["okinawa","okinawa"],["okinawa","kagoshima"],["ogasawara","tokyo"]]) {
      const island = page.locator("#"+view+" path[data-id="+id+"]");
      const target = page.locator("#"+view+" circle[data-id="+id+"]").first();
      await target.click({timeout:1500});
      assert.equal(await island.getAttribute("aria-pressed"),"true");
      await reset();
    }
    assert.deepEqual(errors,[]);
    if (process.env.MAP_PREVIEW) await page.screenshot({path:process.env.MAP_PREVIEW});
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
