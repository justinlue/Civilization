const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({offline:true,reducedMotion:'no-preference'});
    page.setDefaultTimeout(2000);
    const issues = [];
    page.on('pageerror',e=>issues.push(e.message));
    page.on('request',r=>{ if (!r.url().startsWith('file:')) issues.push(r.url()); });
    await page.addInitScript(()=>{
      window.notes = [];
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        notes.push(this.frequency.value);
        return start.apply(this,args);
      };
    });
    const tune = () => page.evaluate(()=>notes.splice(0));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const guide = page.getByRole('img',{name:'Pip the eagle'});
    const says = regex => page.locator('#mascot').getByText(regex).waitFor();
    const label = page.locator('#labels text[data-id=CO]');
    await label.hover();
    assert.ok(await guide.isVisible());
    await says(/Colorado/);
    assert.deepEqual(await tune(),[]);
    await page.keyboard.press('Shift');
    await page.locator('#labels text[data-id=TX]').hover();
    const tick = await tune();
    await label.hover();
    await tune();
    await label.click();

    await says(/Colorado.*stamp/i);
    const stamp = await tune();
    await page.getByRole('button',{name:'Reset view'}).click();
    await page.locator('.state[data-id=CO]').press('Enter');
    await says(/Welcome back.*Colorado/);
    const answer = correct => page.evaluate(correct=>
      dispatchEvent(new CustomEvent('tour:answer',{detail:{correct}})),correct);
    await tune();
    await answer(false);
    await says(/Try again/);
    const wrong = await tune();
    await answer(true);
    const right = await tune();
    await says(/Correct/);
    const animations = () => page.locator('#mascot').evaluate(el=>el.getAnimations({subtree:true}).length);
    assert.ok(await animations() >= 2);
    await page.emulateMedia({reducedMotion:'reduce'});
    await tune();
    await answer(false);
    assert.equal(await animations(),0);
    await page.setViewportSize({width:320,height:740});
    await page.evaluate(()=>{
      for (const path of document.querySelectorAll('.state'))
        if (path.dataset.id !== 'DC') tour.select(path.dataset.id);
    });
    await tune();
    await page.evaluate(()=>tour.select('DC'));
    const dialog = page.getByRole('dialog');
    assert.ok(await dialog.getByRole('img',{name:'Pip the eagle'}).isVisible());
    await says(/All 51 stamps/);
    await dialog.getByRole('button',{name:'Back to map'}).click();
    await page.locator('#hud #mascot').waitFor();
    await page.evaluate(()=>tour.select('DC'));
    assert.ok(await page.locator('#hud').evaluate(el=>el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
    const fanfare = await tune();
    const sounds = [tick,stamp,wrong,right,fanfare];
    assert.ok(sounds.every(notes=>notes.length));
    assert.equal(new Set(sounds.map(String)).size,5);
    const mute = page.getByRole('button',{name:'Mute sound'});
    await mute.click();
    await page.reload();
    assert.equal(await mute.getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Shift');
    await answer(true);
    assert.deepEqual(await tune(),[]);
    await mute.click();
    await answer(true);
    assert.deepEqual(await tune(),right);
    assert.deepEqual(issues,[]);
  } finally {
    await browser.close();
  }
})();
