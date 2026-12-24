#!/usr/bin/env node
/**
 * End-to-end app check (npm run test:app).
 *
 * Drives the REAL app through: loader → mount → home → marketplace →
 * buy/equip a live component backdrop → play a track, asserting no JS
 * errors at every step and that equipped cosmetics actually mount.
 * Saves screenshots to screenshots/ for visual review.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { mkdirSync, writeFileSync } from 'node:fs';

const PORT = Number(process.env.APP_PORT || 5200);
const BASE = `http://localhost:${PORT}`;
const SHOTS = fileURLToPath(new URL('../screenshots/', import.meta.url));

const LAUNCH_ARGS = [
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--disable-dev-shm-usage',
  '--autoplay-policy=no-user-gesture-required',
];

const failures = [];
let passed = 0;
function record(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failures.push(`${name}: ${detail}`);
    console.log(`  ✗ ${name} — ${detail}`);
  }
}

/**
 * Count pixels of a hue inside a layer's rendered output.
 * The layers are WebGL, so we screenshot the element and decode the PNG
 * back inside the page (2D canvas) — composited output, no readback races.
 */
async function sampleLayer(page, selector, kind) {
  const el = page.locator(selector).first();
  if ((await el.count()) === 0) return -1;
  const buf = await el.screenshot();
  const b64 = buf.toString('base64');
  return page.evaluate(
    async ({ b64, kind }) => {
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
        img.src = `data:image/png;base64,${b64}`;
      });
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
      const step = 8;
      let hits = 0;
      for (let y = 0; y < cv.height; y += step) {
        for (let x = 0; x < cv.width; x += step) {
          const i = (y * cv.width + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          if (data[i + 3] < 40) continue;
          if (kind === 'magenta' && r > 120 && b > 100 && g < r - 50 && g < b - 30) hits += 1;
          if (kind === 'cyan' && g > 100 && b > 100 && r < g - 50) hits += 1;
        }
      }
      return hits;
    },
    { b64, kind }
  );
}

/* A tiny 120bpm WAV so the loader has something real to mount. */
function makeWav(path) {
  const sr = 22050;
  const seconds = 4;
  const n = sr * seconds;
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const beat = (t * 2) % 1; // 120 bpm
    const kick = Math.exp(-beat * 14) * Math.sin(2 * Math.PI * 55 * t);
    const tone = 0.22 * Math.sin(2 * Math.PI * 220 * t) * (0.6 + 0.4 * Math.sin(t * 1.5));
    const hat = beat < 0.03 ? (Math.random() * 2 - 1) * 0.25 : 0;
    const s = Math.max(-1, Math.min(1, kick * 0.7 + tone + hat));
    data.writeInt16LE(Math.round(s * 32000), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([header, data]));
}

function startServer() {
  const bin = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url));
  const child = spawn(process.execPath, [bin, '--port', String(PORT), '--strictPort'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', () => {});
  child.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));
  return child;
}

async function waitForServer(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up */
    }
    await sleep(300);
  }
  throw new Error(`dev server never came up: ${url}`);
}

async function main() {
  mkdirSync(SHOTS, { recursive: true });
  const wav = fileURLToPath(new URL('./_test-tone.wav', import.meta.url));
  makeWav(wav);

  const server = startServer();
  let browser;
  const pageErrors = [];
  const consoleErrors = [];

  try {
    await waitForServer(`${BASE}/`);
    browser = await chromium.launch({ headless: true, args: LAUNCH_ARGS });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

    // seed a rich wallet so the buy flow can run
    await context.addInitScript(() => {
      try {
        localStorage.setItem(
          'the-visualizer:wallet:v1',
          JSON.stringify({ credits: 500, songsPlayed: 5 })
        );
      } catch {
        /* ignore */
      }
    });

    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(String(e && e.message ? e.message : e)));
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });

    /* ---- (loader only appears on a truly empty library) → home ---- */
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 40000 });
    if (await page.locator('.loader-layer').count()) {
      await page.waitForSelector('.loader-layer', { timeout: 20000 });
      await page.setInputFiles('input[type="file"][accept*="audio"]', wav);
      await page.waitForTimeout(400);
      await page.click('text=MOUNT DISCS');
    }
    await page.waitForSelector('text=START DISC', { timeout: 15000 });
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}01-home.png` });
    record('app:loader-to-home', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));

    /* ---- corner HUD, single START DISC button, no edge fade ---- */
    const extras = await page.evaluate(() => ({
      coin: !!document.querySelector('.coin-hud .pixel-coin'),
      coinText: document.querySelector('.coin-hud')?.textContent?.trim(),
      hamBorder: getComputedStyle(document.querySelector('.btn-pixel--menu')).borderTopWidth,
      vignette: !!document.querySelector('.vignette'),
      startBtns: [...document.querySelectorAll('.btn-pixel--start')].map((b) => b.textContent.trim()),
    }));
    record(
      'app:corner-hud-and-start-btn',
      extras.coin &&
        extras.hamBorder !== '0px' &&
        !extras.vignette &&
        extras.startBtns.length === 1 &&
        extras.startBtns[0].includes('START DISC'),
      JSON.stringify(extras)
    );

    /* ---- top-left HIDE UI toggle hides everything except itself ---- */
    await page.click('.btn-pixel--uitoggle');
    await page.waitForTimeout(150);
    const hiddenState = await page.evaluate(() => ({
      btnText: document.querySelector('.btn-pixel--uitoggle')?.textContent?.trim(),
      chromeTop: !!document.querySelector('.chrome-top'),
      chromeCorner: !!document.querySelector('.chrome-corner'),
      bottomDock: !!document.querySelector('.bottom-dock'),
    }));
    await page.click('.btn-pixel--uitoggle');
    await page.waitForTimeout(150);
    const restoredText = (await page.textContent('.btn-pixel--uitoggle'))?.trim();
    record(
      'app:hide-ui-toggle',
      hiddenState.btnText === 'SHOW UI' &&
        !hiddenState.chromeTop &&
        !hiddenState.chromeCorner &&
        !hiddenState.bottomDock &&
        restoredText === 'HIDE UI',
      JSON.stringify({ hiddenState, restoredText })
    );

    /* ---- hamburger dropdown menu → opens shop ---- */
    await page.click('.btn-pixel--menu');
    await page.waitForSelector('.menu-drop', { timeout: 5000 });
    const menuRows = await page.evaluate(() =>
      [...document.querySelectorAll('.menu-drop__row')].map((b) => b.textContent.trim())
    );
    await page.click('.menu-drop__row:has-text("SHOP")');
    await page.waitForSelector('.market-grid', { timeout: 10000 });
    const dropClosed = (await page.locator('.menu-drop').count()) === 0;
    record(
      'app:hamburger-menu-dropdown',
      dropClosed &&
        menuRows.some((t) => t.includes('SHOP')) &&
        menuRows.some((t) => t.includes('ADD SONGS')) &&
        menuRows.some((t) => t.includes('CHANGE CD ART')) &&
        menuRows.some((t) => t.includes('RATINGS')),
      JSON.stringify({ dropClosed, menuRows })
    );
    await page.waitForTimeout(300);

    const counts = {};
    for (const label of ['CD ART', 'BLOBS', 'VISUALIZERS', 'BACKDROPS']) {
      await page.click(`.market-tab:has-text("${label}")`);
      await page.waitForTimeout(250);
      counts[label] = await page.locator('.market-item').count();
      await page.screenshot({ path: `${SHOTS}02-shop-${label.replace(/\s+/g, '-').toLowerCase()}.png` });
    }
    const descCount = await page.locator('.market-item__desc').count();
    const gradientBoxes = await page.locator('.market-preview--bg').count();
    record(
      'app:shop-tabs',
      Object.values(counts).every((n) => n >= 10) && descCount >= 10 && gradientBoxes === 0,
      `${JSON.stringify(counts)} descs=${descCount} gradientBoxes=${gradientBoxes}`
    );

    /* ---- detail pages ---- */
    await page.click('.market-tab:has-text("CD ART")');
    await page.click('.market-item:has-text("NEON TOKYO")');
    await page.waitForSelector('.market-detail', { timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}03-detail-cd.png` });
    const cdDetail = await page.evaluate(() => {
      const info = document.querySelector('.market-detail__info')?.getBoundingClientRect();
      const prev = document.querySelector('.market-detail__preview')?.getBoundingClientRect();
      const desc = (document.querySelector('.market-detail__desc')?.textContent || '').trim();
      return {
        descLen: desc.length,
        infoAbovePreview: !!(info && prev && info.top < prev.top),
      };
    });
    record('app:detail-cd', cdDetail.descLen > 15 && cdDetail.infoAbovePreview, JSON.stringify(cdDetail));

    await page.click('.market-detail__back');
    await page.click('.market-tab:has-text("BACKDROPS")');
    await page.click('.market-item:has-text("DOT FIELD")');
    await page.waitForSelector('.market-detail', { timeout: 10000 });
    await page.waitForTimeout(900);
    const liveCanvas = await page.locator('.market-hero--live canvas').count();
    await page.screenshot({ path: `${SHOTS}04-detail-bg-live.png` });
    record('app:detail-live-backdrop', liveCanvas >= 1, `${liveCanvas} canvas`);
    await page.click('.market-detail__back');

    /* ---- buy + equip a live component backdrop ---- */
    await page.click('.market-item:has-text("FERROFLUID")');
    await page.waitForSelector('.market-detail__action', { timeout: 10000 });
    const buyLabel = ((await page.textContent('.market-detail__action')) || '').trim();
    await page.click('.market-detail__action');
    await page.waitForTimeout(250);
    await page.click('.panel--market .icon-close');
    await page.waitForSelector('.market-grid', { state: 'detached', timeout: 10000 });
    await page.waitForTimeout(800);
    const backdropCanvas = await page.locator('.custom-backdrop canvas').count();
    await page.screenshot({ path: `${SHOTS}05-home-ferrofluid.png` });
    record(
      'app:equip-component-backdrop',
      buyLabel.includes('BUY') && backdropCanvas >= 1,
      `action=${buyLabel} canvases=${backdropCanvas}`
    );

    /* ---- play with the live backdrop ---- */
    await page.click('text=START DISC');
    await page.waitForTimeout(2500);
    const playingCanvas = await page.locator('.custom-backdrop canvas').count();
    await page.screenshot({ path: `${SHOTS}06-play-ferrofluid.png` });
    record('app:play-with-backdrop', playingCanvas >= 1 && pageErrors.length === 0, `canvases=${playingCanvas}`);

    /* ---- equip back to the default TOPOGRAPHY backdrop ---- */
    await page.click('.btn-pixel--shop');
    await page.waitForSelector('.market-grid', { timeout: 10000 });
    await page.click('.market-tab:has-text("BACKDROPS")');
    await page.click('.market-item:has-text("TOPOGRAPHY")');
    await page.waitForSelector('.market-detail__action', { timeout: 10000 });
    const equipLabel = ((await page.textContent('.market-detail__action')) || '').trim();
    if (equipLabel.includes('EQUIP')) await page.click('.market-detail__action');
    await page.click('.panel--market .icon-close');
    await page.waitForSelector('.market-grid', { state: 'detached', timeout: 10000 });
    await page.waitForTimeout(700);
    const compGone = (await page.locator('.custom-backdrop canvas').count()) === 0;
    const legacy = await page.locator('.waves-backdrop, .topo-backdrop, .rays-backdrop').count();
    const cyanB = await sampleLayer(page, '.topo-backdrop', 'cyan');
    await page.screenshot({ path: `${SHOTS}08-play-cyan.png` });

    record(
      'app:equip-default-topography',
      equipLabel.includes('EQUIP') && compGone && legacy >= 1 && cyanB > 200,
      `action="${equipLabel}" componentGone=${compGone} legacy=${legacy} cyanPx=${cyanB}`
    );

    /* ---- wallet accounting ---- */
    await page.click('.btn-pixel--shop');
    await page.waitForSelector('.market-wallet', { timeout: 10000 });
    const wallet = ((await page.textContent('.market-wallet')) || '').trim();
    // 500 − 100 (ferrofluid) = 400 (or 410 if 15s listening reward already fired)
    const walletVal = Number(wallet.replace(/\D/g, ''));
    record('app:wallet-deducted', walletVal === 400 || walletVal === 410, wallet);
    await page.click('.panel--market .icon-close');

    /* ---- wait for the 15s listening reward, then end-of-song panel ---- */
    await page.waitForFunction(
      () => {
        const a = document.querySelector('audio');
        return a && a.currentTime >= 15.5;
      },
      null,
      { timeout: 25000 }
    );
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const a = document.querySelector('audio');
      if (a && Number.isFinite(a.duration) && a.duration > 0) a.currentTime = a.duration - 0.2;
    });
    await page.waitForTimeout(900);
    const endPanel = await page.evaluate(() => ({
      phase: document.querySelector('.stage')?.getAttribute('data-phase'),
      buttons: [...document.querySelectorAll('.action-slot .specular-button')].map((b) => b.textContent.trim()),
      coins: document.querySelector('.coin-hud__count')?.textContent?.trim(),
    }));
    record(
      'app:end-panel-shop-and-reward',
      endPanel.phase === 'ENDED' &&
        endPanel.buttons.some((t) => t.includes('OPEN SHOP')) &&
        endPanel.coins === '410',
      JSON.stringify(endPanel)
    );

    record(
      'app:no-page-errors',
      pageErrors.length === 0,
      pageErrors.slice(0, 3).join(' | ')
    );
    if (consoleErrors.length) {
      console.log(`  ℹ console errors (non-fatal): ${consoleErrors.slice(0, 3).join(' | ')}`);
    }
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
  }

  console.log(`\n${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('\nFailures:');
    for (const f of failures) console.log(`  • ${f}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
