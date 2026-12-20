const assert = require('node:assert/strict');
const offline = require('./offline.cjs');

offline(async ({newPage,url}) => {
  const page = await newPage();
  await page.addInitScript(() => {
    window.awards = [];
    window.finishes = 0;
    window.addEventListener('tour:stamp', e => awards.push(e.detail));
    window.addEventListener('tour:complete', () => finishes++);
  });
  await page.goto(url);
  const progress = n => page.locator('#hud').getByText(n+' / 51',{exact:true}).isVisible();
  assert.ok(await progress(0));
  const colorado = page.locator('#labels text[data-id=CO]');
  await colorado.click();
  await page.getByRole('heading',{name:'Colorado'}).waitFor();
  await page.getByRole('button',{name:'Reset view'}).click();
  await colorado.hover();
  assert.match(await page.getByRole('tooltip').innerText(),/Stamped/);
  await colorado.click();
  await page.getByRole('heading',{name:'Colorado'}).waitFor();
  assert.ok(await progress(1));
  assert.deepEqual(await page.evaluate(() => awards),[{id:'CO',name:'Colorado'}]);
  await page.reload();
  assert.ok(await progress(1));
  assert.ok(await page.getByRole('heading',{name:'Colorado'}).isVisible());
  await page.getByRole('button',{name:'Back to map'}).click();
  await page.reload();
  assert.ok(await page.locator('#profile').isHidden());
  await colorado.hover();
  await page.reload();
  assert.match(await page.getByRole('tooltip').innerText(),/Colorado/);
  await page.mouse.move(400,25);
  await page.reload();
  assert.ok(await page.getByRole('tooltip').isHidden());
  await colorado.click();
  await page.getByRole('heading',{name:'Colorado'}).waitFor();
  assert.deepEqual(await page.evaluate(() => awards),[]);
  const reset = page.getByRole('button',{name:'Reset stamps'});
  for (const confirm of [false,true]) {
    page.once('dialog', dialog => confirm ? dialog.accept() : dialog.dismiss());
    await reset.click();
    await page.reload();
    assert.ok(await progress(confirm ? 0 : 1));
    assert.equal(await page.locator('#profile').isHidden(),confirm);
    assert.deepEqual(await page.evaluate(() => awards),[]);
  }
  const certificate = page.getByRole('dialog',{name:/certificate/i});
  await page.evaluate(() => document.querySelectorAll('path.state').forEach(path => {
    if (path.dataset.id !== 'DC') tour.select(path.dataset.id);
  }));
  assert.ok(await progress(50));
  assert.ok(!(await certificate.isVisible()));
  await page.evaluate(() => tour.select('DC'));
  assert.ok(await progress(51));
  assert.ok(await certificate.isVisible());
  await page.keyboard.press('Escape');
  await page.evaluate(() => tour.select('DC'));
  assert.ok(!(await certificate.isVisible()));
  assert.equal(await page.evaluate(() => finishes),1);
  await page.reload();
  assert.ok(await progress(51));
  await page.getByRole('button',{name:'View certificate'}).click();
  await certificate.getByRole('button',{name:'Back to map'}).click();
  assert.ok(!(await certificate.isVisible()));
  const fresh = await newPage();
  await fresh.addInitScript(() => Object.defineProperty(window,'localStorage',{
    get() { throw new Error('Storage disabled'); }
  }));
  await fresh.goto(page.url());
  await fresh.locator('#labels text[data-id=HI]').click();
  await fresh.getByText('Hawaii stamped!',{exact:true}).waitFor();
  assert.ok(await fresh.getByText('1 / 51',{exact:true}).isVisible());
});
