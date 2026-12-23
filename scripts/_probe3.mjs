import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://localhost:5201/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.click('text=START DISC');
await page.waitForTimeout(1000);
// seek near the end of the default track
await page.evaluate(() => {
  const a = document.querySelector('audio');
  if (a && Number.isFinite(a.duration)) a.currentTime = a.duration - 0.4;
});
await page.waitForTimeout(1500);
const state = await page.evaluate(() => ({
  phase: document.querySelector('.stage')?.getAttribute('data-phase'),
  mediaBar: !!document.querySelector('.media-slot'),
  action: !!document.querySelector('.action-slot'),
  buttons: [...document.querySelectorAll('.bottom-dock .specular-button')].map((b) => b.textContent.trim()),
  actionRect: document.querySelector('.action-slot')?.getBoundingClientRect().toJSON(),
  mediaRect: document.querySelector('.media-slot')?.getBoundingClientRect().toJSON(),
  dockRect: document.querySelector('.bottom-dock')?.getBoundingClientRect().toJSON(),
}));
console.log(JSON.stringify(state, null, 2));
await page.screenshot({ path: '/tmp/opencode/probe-ended.png' });
console.log('errors:', errors.slice(0, 5));
await browser.close();
