const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const file = path.resolve(__dirname, '../index.html');

async function offline(run) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const issues = [];
  async function newPage(options) {
    const page = await browser.newPage({ reducedMotion: 'reduce', ...options, offline: true });
    page.setDefaultTimeout(3000);
    page.on('pageerror', e => issues.push(e.message));
    page.on('request', r => {
      if (!r.url().startsWith('file:')) issues.push(r.url());
    });
    return page;
  }
  try {
    await run({ newPage, file, url: pathToFileURL(file).href });
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}

module.exports = offline;
