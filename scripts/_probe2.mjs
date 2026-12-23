import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5201/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

const ham = await page.evaluate(() => {
  const el = document.querySelector('.btn-pixel--menu');
  if (!el) return { exists: false };
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const slot = document.querySelector('.hamburger-slot');
  const sr = slot?.getBoundingClientRect();
  return {
    exists: true,
    rect: [r.x, r.y, r.width, r.height],
    visible: cs.visibility, display: cs.display, opacity: cs.opacity,
    zIndex: cs.zIndex,
    slotRect: sr ? [sr.x, sr.y, sr.width, sr.height] : null,
    text: el.textContent.trim(),
    topElAtPoint: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.className || 'none',
  };
});
console.log('hamburger:', JSON.stringify(ham, null, 2));
await page.screenshot({ path: '/tmp/opencode/probe-home.png' });

// start the disc, then seek near the end to trigger ENDED
await page.click('text=START DISC');
await page.waitForTimeout(1200);
const media = await page.evaluate(() => {
  const bar = document.querySelector('.media-bar');
  return bar ? bar.className : 'no-media-bar';
});
console.log('media:', media);
// seek near end via clicking progress bar end or via app state
await page.evaluate(() => {
  const prog = document.querySelector('.media-progress, .progress, [class*="progress"]');
  return prog ? prog.className : 'none';
});
await page.screenshot({ path: '/tmp/opencode/probe-play.png' });

// find the seek element
const seekInfo = await page.evaluate(() => {
  const els = [...document.querySelectorAll('[class*="progress"], [class*="seek"], [class*="scrub"], [class*="timeline"]')];
  return els.map((e) => ({ cls: e.className, tag: e.tagName, r: e.getBoundingClientRect().toJSON() }));
});
console.log('seek candidates:', JSON.stringify(seekInfo, null, 2));
console.log('errors:', errors.slice(0, 5));
await browser.close();
