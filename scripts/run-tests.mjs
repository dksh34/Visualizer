#!/usr/bin/env node
/**
 * Backdrop / marketplace test runner.
 *
 *   npm run test:backdrops
 *
 * Boots the Vite dev server, then drives Chromium (software WebGL) through:
 *   1. every backdrop component × 5 synthetic-sound patterns (ballad, pop,
 *      edm, trap, ambient) — 5 runs each, asserting the animation loop ran,
 *      beats were detected, no page errors and no WebGL context loss;
 *   2. an all-components stress run;
 *   3. the engine suite (viz styles × palettes, cdArt patterns, carousel
 *      shot painters, catalog sanity, SignalOrb shape variants);
 *   4. the marketplace UI flow (tabs → detail → carousel → buy/equip).
 *
 * Exits non-zero if anything fails.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = Number(process.env.TEST_PORT || 5199);
const BASE = `http://localhost:${PORT}`;
const DURATION = Number(process.env.TEST_DUR || 2200);

const BACKGROUNDS = [
  'Ferrofluid',
  'DotGrid',
  'DotField',
  'Ballpit',
  'MagicRings',
  'MicroSlats',
  'NeonGlyphs',
  'AcidSquares',
  'LiquidChrome',
  'Lightfall',
];
const PATTERNS = ['ballad', 'pop', 'edm', 'trap', 'ambient'];

const LAUNCH_ARGS = [
  // real GPU first (AMD radeonsi via ANGLE/GL), SwiftShader stays allowed
  // as an automatic fallback via --enable-unsafe-swiftshader
  '--use-gl=angle',
  '--use-angle=gl',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
  '--enable-webgl',
  '--disable-dev-shm-usage',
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
      /* not up yet */
    }
    await sleep(300);
  }
  throw new Error(`dev server never came up: ${url}`);
}

async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true, args: LAUNCH_ARGS });
  } catch (err) {
    if (process.env.CHROMIUM_PATH) {
      return await chromium.launch({
        headless: true,
        executablePath: process.env.CHROMIUM_PATH,
        args: LAUNCH_ARGS,
      });
    }
    throw err;
  }
}

function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e && e.message ? e.message : e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function runBackdrop(context, bg, pattern) {
  const page = await context.newPage();
  const errors = watch(page);
  const name = `${bg} × ${pattern}`;
  try {
    await page.goto(`${BASE}/test-backdrops.html?bg=${bg}&pattern=${pattern}&dur=${DURATION}`, {
      waitUntil: 'domcontentloaded',
      timeout: 40000,
    });
    await page.waitForFunction(() => window.__TEST_DONE, null, { timeout: 30000 });
    const done = await page.evaluate(() => window.__TEST_DONE);
    const minFrames = Math.round((DURATION / 1000) * 20);
    const ok =
      !done.error &&
      errors.length === 0 &&
      done.frames >= minFrames &&
      done.beats >= 1 &&
      done.contextLost === 0 &&
      done.canvases >= 1;
    record(
      name,
      ok,
      `frames=${done.frames} beats=${done.beats} energy=${done.energy} ctxlost=${done.contextLost}` +
        (errors.length ? ` errors=${errors.slice(0, 2).join(' | ')}` : '')
    );
  } catch (err) {
    record(name, false, `${String(err.message).split('\n')[0]}${errors.length ? ` | ${errors[0]}` : ''}`);
  } finally {
    await page.close();
  }
}

async function runStress(context) {
  const page = await context.newPage();
  const errors = watch(page);
  try {
    await page.goto(`${BASE}/test-backdrops.html?bg=all&pattern=trap&dur=4000`, {
      waitUntil: 'domcontentloaded',
      timeout: 40000,
    });
    await page.waitForFunction(() => window.__TEST_DONE, null, { timeout: 30000 });
    const done = await page.evaluate(() => window.__TEST_DONE);
    const ok = !done.error && errors.length === 0 && done.frames >= 48 && done.contextLost === 0;
    record(
      'stress:all-10-components',
      ok,
      `frames=${done.frames} beats=${done.beats} canvases=${done.canvases} ctxlost=${done.contextLost}` +
        (errors.length ? ` errors=${errors.slice(0, 2).join(' | ')}` : '')
    );
  } catch (err) {
    record('stress:all-10-components', false, `${String(err.message).split('\n')[0]}${errors.length ? ` | ${errors[0]}` : ''}`);
  } finally {
    await page.close();
  }
}

async function runEngineSuite(context) {
  const page = await context.newPage();
  const errors = watch(page);
  try {
    await page.goto(`${BASE}/test-backdrops.html?suite=engine`, {
      waitUntil: 'domcontentloaded',
      timeout: 40000,
    });
    await page.waitForFunction(() => window.__TEST_DONE === true, null, { timeout: 90000 });
    const results = await page.evaluate(() => window.__TEST_RESULTS || []);
    const bad = results.filter((r) => !r.ok);
    record(
      'engine:suite',
      bad.length === 0 && errors.length === 0,
      bad.length
        ? bad.map((b) => `${b.name}(${b.err})`).join(' | ')
        : `${results.length} checks passed` + (errors.length ? ` errors=${errors[0]}` : '')
    );
    const failedNames = bad.map((b) => b.name);
    if (failedNames.length) console.log(`    failed: ${failedNames.join(', ')}`);
  } catch (err) {
    record('engine:suite', false, `${String(err.message).split('\n')[0]}${errors.length ? ` | ${errors[0]}` : ''}`);
  } finally {
    await page.close();
  }
}

async function runShopSuite(context) {
  const page = await context.newPage();
  const errors = watch(page);
  try {
    await page.goto(`${BASE}/test-backdrops.html?suite=shop`, {
      waitUntil: 'domcontentloaded',
      timeout: 40000,
    });
    await page.waitForSelector('.market-item', { timeout: 20000 });

    /* tab counts — every category needs 10+ items */
    const counts = {};
    for (const label of ['CD ART', 'BLOBS', 'VISUALIZERS', 'BACKDROPS']) {
      await page.click(`.market-tab:has-text("${label}")`);
      await page.waitForTimeout(120);
      counts[label] = await page.locator('.market-item').count();
    }
    record(
      'shop:tab-counts',
      Object.values(counts).every((n) => n >= 10),
      JSON.stringify(counts)
    );

    /* detail page: description + 3 carousel images + live component hero */
    await page.click('.market-tab:has-text("BACKDROPS")');
    await page.click('.market-item:has-text("DOT FIELD")');
    await page.waitForSelector('.market-detail', { timeout: 10000 });
    await page.waitForTimeout(600); // let the live backdrop spin up
    const desc = (await page.textContent('.market-detail__desc')) || '';
    const widths = await page.$$eval('.market-strip__cell img', (els) => els.map((e) => e.naturalWidth));
    const liveCanvases = await page.locator('.market-hero--live canvas').count();
    record(
      'shop:detail-page',
      desc.trim().length > 15 && widths.length === 3 && widths.every((w) => w > 0) && liveCanvases >= 1,
      `desc=${desc.trim().length}ch imgs=${widths.join(',')} liveCanvas=${liveCanvases}`
    );

    /* carousel selection */
    await page.click('.market-strip__cell:nth-child(3)');
    const on = await page.$$eval('.market-strip__cell', (els) => els.map((e) => e.classList.contains('is-on')));
    record('shop:carousel', on.length === 3 && on[2] === true && on[0] === false, JSON.stringify(on));

    /* back to grid */
    await page.click('.market-detail__back');
    await page.waitForSelector('.market-grid', { timeout: 10000 });
    record('shop:back-nav', true);

    /* buy → auto-equip → wallet deducts */
    await page.click('.market-tab:has-text("CD ART")');
    const walletBefore = ((await page.textContent('.market-wallet')) || '').trim();
    await page.click('.market-item:has-text("GOLD RUSH")');
    await page.waitForSelector('.market-detail__action', { timeout: 10000 });
    const buyLabel = ((await page.textContent('.market-detail__action')) || '').trim();
    await page.click('.market-detail__action');
    await page.waitForTimeout(200);
    const walletAfter = ((await page.textContent('.market-wallet')) || '').trim();
    const actionAfter = ((await page.textContent('.market-detail__action')) || '').trim();
    record(
      'shop:buy-flow',
      walletBefore.includes('200') && buyLabel.includes('BUY') && walletAfter.includes('165') && actionAfter.includes('EQUIPPED'),
      `${walletBefore} → ${walletAfter}, action "${buyLabel}" → "${actionAfter}"`
    );

    record('shop:no-page-errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  } catch (err) {
    record('shop:flow', false, `${String(err.message).split('\n')[0]}${errors.length ? ` | ${errors[0]}` : ''}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const server = startServer();
  let browser;
  try {
    await waitForServer(`${BASE}/test-backdrops.html`);
    browser = await launchBrowser();
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });

    console.log('\n── backdrop runs (10 components × 5 sound patterns) ──');
    for (const bg of BACKGROUNDS) {
      for (const pattern of PATTERNS) {
        await runBackdrop(context, bg, pattern);
      }
    }

    console.log('\n── stress ──');
    await runStress(context);

    console.log('\n── engine + catalog suite ──');
    await runEngineSuite(context);

    console.log('\n── marketplace ui ──');
    await runShopSuite(context);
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
