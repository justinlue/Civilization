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
    await page.goto(pathToFileURL(path.join(__dirname,"../index.html")).href);
    const book = page.getByRole("button",{name:/Stamp rally/});
    const visit = selector => page.locator(selector).dispatchEvent("click");
    await visit("#main path[data-id=tokyo]");
    await visit("#ogasawara path[data-id=tokyo]");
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
    await page.mouse.click(800,180);
    assert.match(await book.innerText(),/1 \/ 47/);
    await page.locator("path[data-id]").evaluateAll(paths=>{
      for (const path of paths) path.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    });
    assert.ok(await album.getByText("日本一周 制覇",{exact:true}).isVisible());
    assert.match(await album.innerText(),/47 \/ 47/);
    await album.getByRole("button",{name:"Back to map"}).click();
    await visit("#main path[data-id=tokyo]");
    assert.ok(!await album.isVisible());
    await page.reload();
    await page.mouse.move(800,180);
    const tooltip = page.getByRole("tooltip");
    assert.match(await tooltip.innerText(),/北海道.*札幌.*Uncollected/s);
    await page.mouse.click(800,180);
    await page.getByRole("button",{name:"Reset view"}).click();
    await page.mouse.move(800,180);
    assert.match(await tooltip.innerText(),/北海道.*札幌.*Collected/s);
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
