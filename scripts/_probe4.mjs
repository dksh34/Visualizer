import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=gl', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto('http://localhost:5201/', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);

/* ---- home: coin hud + hamburger + play now, no vignette ---- */
const home = await page.evaluate(() => {
  const hud = document.querySelector('.coin-hud');
  const ham = document.querySelector('.btn-pixel--menu');
  const hamR = ham?.getBoundingClientRect();
  const top = hamR ? document.elementFromPoint(hamR.x + hamR.width / 2, hamR.y + hamR.height / 2) : null;
  return {
    coin: hud?.textContent?.trim(),
    coinSvg: hud?.querySelector('svg.pixel-coin')?.getBoundingClientRect().width,
    hamVisible: ham ? getComputedStyle(ham).borderTopWidth : 'none',
    hamHit: top ? top.className || top.tagName : 'none',
    vignette: !!document.querySelector('.vignette'),
    playNow: !![...document.querySelectorAll('.btn-pixel--playnow')].find((b) => b.textContent.includes('PLAY NOW')),
    dockButtons: [...document.querySelectorAll('.bottom-dock .specular-button')].map((b) => b.textContent.trim()),
  };
});
console.log('HOME:', JSON.stringify(home, null, 2));
await page.screenshot({ path: '/tmp/opencode/n-home.png' });

/* ---- play + end the song ---- */
await page.click('text=PLAY NOW');
await page.waitForTimeout(900);
const playing = await page.evaluate(() => document.querySelector('.stage')?.getAttribute('data-phase'));
console.log('after PLAY NOW phase:', playing);

await page.evaluate(() => {
  const a = document.querySelector('audio');
  if (a && Number.isFinite(a.duration)) a.currentTime = a.duration - 0.4;
});
await page.waitForTimeout(1400);
const ended = await page.evaluate(() => ({
  phase: document.querySelector('.stage')?.getAttribute('data-phase'),
  actionButtons: [...document.querySelectorAll('.action-slot .specular-button')].map((b) => b.textContent.trim()),
}));
console.log('ENDED:', JSON.stringify(ended, null, 2));
await page.screenshot({ path: '/tmp/opencode/n-ended.png' });

/* ---- open shop from the SESSION END panel ---- */
await page.click('.btn-pixel--shop-end');
await page.waitForSelector('.market-grid', { timeout: 10000 });
console.log('shop opened from action panel: yes');
await page.click('.panel--market .icon-close');
await page.waitForSelector('.market-grid', { state: 'detached', timeout: 10000 });

/* ---- picker: play button + auto-select on add ---- */
await page.click('text=SELECT NEW SONG');
await page.waitForSelector('.modal-backdrop--picker', { timeout: 10000 });
await page.waitForTimeout(400);
const picker = await page.evaluate(() => ({
  buttons: [...document.querySelectorAll('.picker-foot .specular-button')].map((b) => b.textContent.trim()),
  activeRow: document.querySelector('.track-list--picker .track-row.is-active .track-name')?.textContent,
}));
console.log('PICKER:', JSON.stringify(picker, null, 2));
await page.screenshot({ path: '/tmp/opencode/n-picker.png' });

// add a wav → new track must become selected
await page.setInputFiles('input[type="file"][accept*="audio"]', new URL('../scripts/_test-tone.wav', import.meta.url).pathname);
await page.waitForTimeout(600);
const afterAdd = await page.evaluate(() => ({
  rows: [...document.querySelectorAll('.track-list--picker .track-row')].map((r) => ({
    name: r.querySelector('.track-name')?.textContent,
    active: r.classList.contains('is-active'),
  })),
}));
console.log('AFTER ADD:', JSON.stringify(afterAdd, null, 2));

// PLAY SELECTED should start the new track
await page.click('text=PLAY SELECTED');
await page.waitForTimeout(900);
const afterPlay = await page.evaluate(() => ({
  phase: document.querySelector('.stage')?.getAttribute('data-phase'),
  title: document.querySelector('.mb-title')?.textContent,
  pickerGone: !document.querySelector('.modal-backdrop--picker'),
}));
console.log('AFTER PLAY SELECTED:', JSON.stringify(afterPlay, null, 2));
await page.screenshot({ path: '/tmp/opencode/n-playnew.png' });

console.log('errors:', errors.slice(0, 6));
await browser.close();
