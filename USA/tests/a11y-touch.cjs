const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

async function checkLookup(page, touch) {
  const profile = page.locator('#profile');
  const panel = profile.getByRole('tabpanel');
  const link = panel.getByRole('link').first();
  const term = await link.innerText();
  const name = 'Open a Google search for ' + term + ' in a new tab';
  assert.equal(await link.getAttribute('title'), name);
  assert.ok(await link.and(panel.getByRole('link',{name,exact:true})).isVisible());
  if (!touch) {
    await page.keyboard.press('Tab');
    assert.ok(await link.evaluate(el => {
      const style = getComputedStyle(el);
      return el.matches(':focus-visible') && style.outlineStyle !== 'none' &&
        parseFloat(style.outlineWidth) >= 2 && !el.getAnimations().length;
    }), 'Tab should visibly focus the first Lookup link without motion');
  }

  const state = async () => ({
    selected: await page.locator('.state[aria-pressed=true]').getAttribute('data-id'),
    stamps: await page.locator('#stamp-count').innerText(),
    tab: await profile.getByRole('tab',{selected:true}).innerText(),
    content: await profile.innerText()
  });
  const before = await state();
  const url = 'https://www.google.com/search?q=' + encodeURIComponent(term);
  await page.context().route(url, route => route.fulfill({body:'offline'}), {times:1});
  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    touch ? link.tap() : page.keyboard.press('Enter')
  ]);
  assert.equal(popup.url(), url);
  await popup.close();
  assert.deepEqual(await state(), before);
}

offline(async ({newPage,url}) => {
  const page = await newPage();
  await page.goto(url);
  const press = key => page.keyboard.press(key);
  const focused = async locator => assert.ok(await locator.evaluate(el => el.matches(':focus')), String(locator));
  const states = page.locator('#land').getByRole('button');
  assert.equal(await states.count(),51);
  const profile = page.locator('#profile');
  const pins = page.locator('#markers').getByRole('button');
  await states.first().focus();
  await press('Tab');
  await focused(states.nth(1));
  await press('Space');
  await focused(pins.first());
  async function visibleFocus(target) {
    await focused(target);
    const box = await target.boundingBox();
    const map = await page.locator('#map').boundingBox();
    const panel = await profile.boundingBox();
    assert.ok(box.x>=map.x && box.x+box.width<=(panel?.x ?? map.width) &&
      box.y>=map.y && box.y+box.height<=map.y+map.height,JSON.stringify(box));
  }
  await press('Shift+Tab');
  await visibleFocus(states.last());
  await press('Tab');
  await visibleFocus(pins.first());
  await press('Tab');
  await focused(pins.nth(1));
  await press('Enter');
  const city = profile.getByRole('button',{name:'Close city'});
  assert.ok(await city.isVisible());
  await press('Escape');
  assert.ok(await city.isHidden());
  await focused(pins.nth(1));
  await press('Space');
  await city.click();
  await focused(pins.nth(1));
  await press('Escape');
  assert.ok(await profile.isHidden());
  await focused(states.nth(1));

  const width = async () => (await states.first().boundingBox()).width;
  const initial = await width();
  await press('+');
  assert.ok(await width() > initial);
  await press('-');
  assert.ok(Math.abs(await width()-initial)<1);
  await press('Enter');
  await press('0');
  await focused(states.nth(1));
  assert.ok(Math.abs(await width()-initial)<1);
  await press('Enter');
  const tabs = profile.getByRole('tab');
  for (let steps=0; steps<15 && !await page.locator('[role=tab]:focus').count(); steps++) await press('Tab');
  await focused(tabs.first());
  await press('ArrowLeft');
  await focused(tabs.last());
  assert.equal(await profile.getByRole('tab',{selected:true}).innerText(),'Universities');
  await press('Space');
  await press('Tab');
  await focused(profile.getByRole('tabpanel',{name:'Universities'}));
  await checkLookup(page, false);
  await press('Escape');
  await focused(states.nth(1));

  for (let i=0;i<5;i++) await press('+');
  await press('Tab');
  await visibleFocus(states.nth(2));
  await press('Shift+Tab');
  await visibleFocus(states.nth(1));

  // Shift+Tab during a flight must keep the new focus in view.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await press('0');
  await page.waitForTimeout(500);
  await states.first().press('Enter');
  await press('Shift+Tab');
  await page.waitForTimeout(500);
  await visibleFocus(states.last());
  // Enter alone transfers focus without interrupting the flight.
  await press('0');
  await page.waitForTimeout(500);
  await states.last().focus();
  for (let i=0;i<6;i++) await press('+');
  await press('Enter');
  await focused(pins.first());
  await page.waitForTimeout(500);
  const wyoming = await states.last().boundingBox();
  assert.ok(Math.abs(wyoming.x+wyoming.width/2-(await profile.boundingBox()).x/2)<2,JSON.stringify(wyoming));

  // Pan the last pin beneath the side panel, then tab back from the controls.
  const last = await pins.last().boundingBox();
  const edge = (await profile.boundingBox()).x;
  await page.mouse.move(50,200);
  await page.mouse.down();
  await page.mouse.move(50+edge+60-last.x,200);
  await page.mouse.up();
  assert.ok((await pins.last().boundingBox()).x>edge);
  await page.getByRole('button',{name:'Zoom in'}).press('Shift+Tab');
  await visibleFocus(pins.last());

  const phone = await newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:680}});
  await phone.goto(url);
  const texas = phone.getByRole('button',{name:'Texas',exact:true});
  const box = () => texas.boundingBox();
  const before = await box();
  const session = await phone.context().newCDPSession(phone);
  const touch = (type,...touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
  const x = Math.round(before.x+before.width/2), y = Math.round(before.y+before.height/2);
  await touch('touchStart',{x,y});
  await touch('touchMove',{x:x+45,y});
  await touch('touchEnd');
  assert.ok((await box()).x > before.x+40);
  await touch('touchStart',{x:140,y:310},{x:220,y:310});
  await touch('touchMove',{x:100,y:310},{x:260,y:310});
  await touch('touchEnd');
  assert.ok((await box()).width > before.width*1.9);
  const sheet = phone.locator('#profile');
  assert.ok(await sheet.isHidden());
  await phone.getByRole('button',{name:'Reset view'}).tap();
  await phone.touchscreen.tap(x,y);
  const bounds = await sheet.boundingBox();
  assert.ok(bounds.width===360 && bounds.y>=340 && bounds.y+bounds.height===680);
  await sheet.getByRole('tab',{name:'Transport'}).tap();
  assert.ok(await sheet.getByRole('tabpanel',{name:'Transport'}).isVisible());
  await checkLookup(phone, true);

  const pin = phone.locator('#markers .pin').first();
  await pin.tap();
  assert.ok(await sheet.locator('#city-card').isVisible());
  await sheet.getByRole('button',{name:'Close city'}).tap();
  // Button zoom keeps the visible map centered over the sheet.
  const framed = await box();
  await phone.getByRole('button',{name:'Zoom in'}).tap();
  await phone.getByRole('button',{name:'Zoom in'}).tap();
  const after = await box();
  assert.ok(after.width > framed.width*1.9);
  assert.ok(Math.abs(after.y+after.height/2-(framed.y+framed.height/2))<2);
  const start = await pin.boundingBox();
  const center = {x:start.x+start.width/2,y:start.y+start.height/2};
  await touch('touchStart',center);
  await touch('touchMove',{x:center.x+35,y:center.y});
  await touch('touchEnd');
  assert.ok((await pin.boundingBox()).x > start.x+30);
  assert.ok(await sheet.locator('#city-card').isHidden());
});
