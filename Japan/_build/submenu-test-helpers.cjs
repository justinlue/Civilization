const assert = require("node:assert/strict");

const SUBMENU_ENTRIES = [
  { name: "Attractions", key: "attractions", getDescription: p => p.entryDescriptions.attractions, getItems: p => p.spots },
  { name: "Specialties", key: "specialties", getDescription: p => p.entryDescriptions.specialties, getItems: p => p.foods },
  { name: "Transport", key: "transport", getDescription: p => p.entryDescriptions.transport, getItems: p => [p.access] },
  { name: "Landscapes", key: "landscapes", getDescription: p => p.landscapes.description, getItems: p => p.landscapes.items },
  { name: "Natural resources", key: "naturalResources", getDescription: p => p.naturalResources.description, getItems: p => p.naturalResources.items },
  { name: "Universities", key: "universities", getDescription: p => p.universities.description, getItems: p => p.universities.items },
];

// Mirrors the placeholder regex in validate.py: text()
const PLACEHOLDER_RE = /[?？\uFFFD]|いや|使わない|未定|仮置き|\b(?:todo|tbd|placeholder|null)\b/i;

async function assertInlineSubmenuSvg(panel, label, expectedArt) {
  const svg = panel.locator("svg");
  assert.equal(await svg.count(), 1, `${label}: expected exactly one inline SVG illustration`);
  assert.equal(await svg.first().isVisible(), true, `${label}: SVG illustration should be visible`);
  if (expectedArt) {
    assert.equal(await svg.first().getAttribute("data-art"), expectedArt,
      `${label}: expected SVG data-art="${expectedArt}"`);
  }
  const svgHtml = await svg.first().evaluate(el => el.outerHTML);
  assert.equal(/<img\b|data:|href\s*=\s*["']https?:|url\(/i.test(svgHtml), false,
    `${label}: inline SVG must not contain raster/base64, external href, or url() refs`);
  assert.equal(await panel.locator("img").count(), 0, `${label}: tabpanel must not contain <img>`);
  return svgHtml;
}

async function readSubmenuState(profile) {
  return profile.evaluate(() => {
    const active = document.activeElement;
    const tabs = [...document.querySelectorAll('.submenu-tabs [role="tab"]')].map(el => ({
      key: el.dataset.submenuTab,
      selected: el.getAttribute("aria-selected"),
      tabindex: el.getAttribute("tabindex"),
    }));
    const panel = document.querySelector('.submenu-panel[role="tabpanel"]');
    const style = active ? getComputedStyle(active) : null;
    const focusStyle = style ? {
      outlineStyle: style.outlineStyle,
      outlineWidth: parseFloat(style.outlineWidth) || 0,
      outlineColor: style.outlineColor,
      matchesFocusVisible: active.matches(":focus-visible"),
    } : null;
    return {
      focusedKey: active?.dataset?.submenuTab || null,
      focusedRole: active?.getAttribute("role") || null,
      focusVisible: focusStyle?.matchesFocusVisible || false,
      outlineStyle: focusStyle?.outlineStyle || "none",
      outlineWidth: focusStyle?.outlineWidth || 0,
      focusStyle,
      tabs,
      panelId: panel?.id || null,
      panelLabelledBy: panel?.getAttribute("aria-labelledby") || null,
      panelContent: panel?.querySelector(".submenu-content")?.textContent?.trim() || "",
      panelText: panel?.innerText || "",
    };
  });
}

async function assertReducedMotionDurations(profile) {
  const motionDurations = await profile.evaluate(() =>
    [...document.querySelectorAll(".submenu-tab, .submenu-panel")].map(el => ({
      sel: el.id || el.className,
      transition: getComputedStyle(el).transitionDuration,
      animation: getComputedStyle(el).animationDuration,
    }))
  );
  for (const d of motionDurations) {
    assert.ok(d.transition.split(",").every(v => parseFloat(v) === 0),
      `Reduced motion: expected 0s transitionDuration for ${d.sel}, got ${d.transition}`);
    assert.ok(d.animation.split(",").every(v => parseFloat(v) === 0),
      `Reduced motion: expected 0s animationDuration for ${d.sel}, got ${d.animation}`);
  }
}

module.exports = {
  SUBMENU_ENTRIES,
  PLACEHOLDER_RE,
  assertInlineSubmenuSvg,
  readSubmenuState,
  assertReducedMotionDurations,
};
