const {visit,point} = require("./pointer.cjs");
const {prefectures} = require("./content.json");
const {chromium} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const path = require("node:path");

(async () => {
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const page = await browser.newPage({offline:true,reducedMotion:"reduce"});
    page.setDefaultTimeout(2000);
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    await page.clock.install();
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    const book = page.getByRole("button",{name:/Stamp rally/});
    const home = page.getByRole("button",{name:"Reset view"});
    await visit(page,"main","tokyo");
    await home.click();
    await visit(page,"ogasawara","tokyo");
    assert.match(await book.innerText(),/1 \/ 47/);
    await book.click();
    const album = page.getByRole("dialog");
    assert.ok(await album.getByText("東京都",{exact:true}).isVisible());
    await page.reload();
    assert.match(await book.innerText(),/1 \/ 47/);
    await book.click();
    const reset = album.getByRole("button",{name:"Reset stamps"});
    page.once("dialog",dialog=>dialog.dismiss());
    await reset.click();
    assert.ok(await album.getByText("東京都",{exact:true}).isVisible());
    page.once("dialog",dialog=>dialog.accept());
    await reset.click();
    await page.reload();
    assert.match(await book.innerText(),/0 \/ 47/);
    await page.addInitScript(()=>Object.defineProperty(window,"localStorage",{
      get(){throw new DOMException("Storage denied","SecurityError");}
    }));
    await page.reload();
    for (const pref of prefectures) {
      await visit(page,pref.id==="okinawa"?"okinawa":"main",pref.id);
      if (!await album.isVisible()) await home.click();
    }
    assert.ok(await album.getByText("日本一周 制覇",{exact:true}).isVisible());
    await require("./copy.cjs")(album.locator("#certificate strong"));
    assert.match(await album.innerText(),/47 \/ 47/);
    await album.getByRole("button",{name:"Back to map"}).click();
    await home.click();
    await visit(page,"main","tokyo");
    assert.ok(!await album.isVisible());
    await page.reload();
    const coords = await point(page.getByLabel("北海道",{exact:true}));
    await page.mouse.move(...coords);
    const tooltip = page.getByRole("tooltip");
    assert.match(await tooltip.innerText(),/北海道.*札幌.*Uncollected/s);
    await visit(page,"main","hokkaido");
    await page.getByRole("button",{name:"Reset view"}).click();
    await page.mouse.move(...coords);
    assert.match(await tooltip.innerText(),/北海道.*札幌.*Collected/s);
    await require("./copy.cjs")(tooltip);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
