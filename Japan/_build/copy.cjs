const assert = require("node:assert/strict");

// Use Chrome's native selection and paste into a plain-text field.
module.exports = async function assertCopy(locator) {
  const page = locator.page();
  await locator.scrollIntoViewIfNeeded();
  const {x,y} = await locator.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode());
    const rect = [...range.getClientRects()].find(r => r.width && r.height);
    return {x:rect.left-1,y:rect.top+rect.height/2};
  });
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+48,y,{steps:5});
  await page.mouse.up();
  const selected = await page.evaluate(() => getSelection().toString());
  assert.ok(selected.trim() && (await locator.innerText()).includes(selected), "Select text from "+locator);
  await page.keyboard.press("ControlOrMeta+c");
  await locator.evaluate(el => {
    const field = document.createElement("textarea");
    field.id = "paste-check";
    (el.closest("dialog") || document.body).append(field);
    field.focus();
  });
  await page.keyboard.press("ControlOrMeta+v");
  const field = page.locator("#paste-check");
  assert.equal(await field.inputValue(), selected);
  await field.evaluate(el => el.remove());
};
