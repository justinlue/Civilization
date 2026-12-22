const assert = require('node:assert/strict');

// Compare each visible field separately, preserving order and repeated mentions.
async function checkLinks(container, terms, selector, wholeWords = false) {
  const fields = await container.locator(selector).evaluateAll(nodes => nodes.map(node => ({
    text:node.textContent,
    links:[...node.querySelectorAll('a')].map(a => ({
      term:a.textContent, href:a.getAttribute('href'), target:a.target, rel:a.rel,
      label:a.getAttribute('aria-label'), title:a.title,
      onControl:!!a.closest('button,[role=button],[role=tab]')
    }))
  })));
  const found = [];
  for (const {text,links} of fields) {
    // Enumerate literal occurrences independently of the app's rendering code.
    const matches = [];
    for (const term of terms) {
      for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term,i+1)) {
        const end = i + term.length;
        if (wholeWords && /[A-Za-z0-9_]/.test((text[i-1] || '') + (text[end] || ''))) continue;
        matches.push({i,end,term});
      }
    }
    const expected = [];
    let cursor = 0;
    for (const match of matches.sort((a,b) => a.i-b.i || b.end-a.end)) {
      if (match.i < cursor) continue;
      expected.push(match.term);
      cursor = match.end;
    }
    assert.deepEqual(links.map(link => link.term),expected,text);
    for (const link of links) {
      assert.equal(link.href,'https://www.google.com/search?q=' + encodeURIComponent(link.term));
      assert.equal(link.target,'_blank');
      assert.equal(link.rel,'noopener noreferrer');
      assert.ok(link.title.includes('Google') && link.title.includes(link.term));
      assert.equal(link.label,link.title);
      assert.ok(!link.onControl);
      found.push(link.term);
    }
  }
  assert.equal(await container.locator('a').count(),found.length, 'Links outside readable fields');
  return found;
}

async function checkLookup(page, touch, {linkName, selection, count}) {
  const profile = page.locator('#profile');
  const panel = profile.getByRole('tabpanel');
  const link = panel.getByRole('link').first();
  const term = await link.innerText();
  const name = linkName(term);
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
    selected: await page.locator(selection).getAttribute('data-id'),
    stamps: await page.locator(count).innerText(),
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

module.exports = {checkLinks, checkLookup};
