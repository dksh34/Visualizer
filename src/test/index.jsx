/**
 * Playwright-driven test rig (test-backdrops.html).
 *
 * Modes:
 *   ?bg=Ferrofluid&pattern=edm   — one backdrop component driven by the real
 *                                  PixelVisualizer fed a synthetic analyser
 *                                  (5 patterns = 5 runs per background).
 *   ?bg=all                      — all 10 components mounted at once (stress).
 *   ?suite=engine                — viz styles × palettes, cdArt patterns,
 *                                  catalog shots, SignalOrb variants.
 *   ?suite=shop                  — Marketplace modal for UI flow tests.
 *
 * Every mode finishes by setting window.__TEST_DONE (and __TEST_RESULTS /
 * __TEST_DONE payload where relevant) which the Playwright runner asserts on.
 */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PixelVisualizer } from '../engine/visualizer';
import ReactiveBackdrop from '../components/backdrops/ReactiveBackdrop';
import { ITEMS, itemsOfType } from '../market/catalog';
import { itemShots } from '../market/shots';
import { generateCdArt, cdArtCanvas } from '../engine/cdArt';
import SignalOrb from '../components/SignalOrb';
import MarketModal from '../components/MarketModal';
import '../styles/global.css';

const params = new URLSearchParams(window.location.search);
const SUITE = params.get('suite');
const BG = params.get('bg');
const PATTERN = params.get('pattern') || 'pop';
const DURATION = Number(params.get('dur') || 2200);

/* ---------------------------------------------------- synthetic soundtrack */

const PATTERNS = {
  ballad: { bpm: 72, low: 0.55, mid: 0.42, high: 0.18, air: 0.1 },
  pop: { bpm: 108, low: 0.72, mid: 0.5, high: 0.34, air: 0.16 },
  edm: { bpm: 128, low: 0.95, mid: 0.52, high: 0.44, air: 0.2 },
  trap: { bpm: 140, low: 1.0, mid: 0.36, high: 0.6, air: 0.24 },
  ambient: { bpm: 60, low: 0.32, mid: 0.36, high: 0.26, air: 0.3 },
};

function makeMockAnalyser(patternName) {
  const p = PATTERNS[patternName] || PATTERNS.pop;
  const fftSize = 2048;
  const sr = 44100;
  const binHz = sr / fftSize;

  return {
    fftSize,
    frequencyBinCount: fftSize / 2,
    context: { sampleRate: sr },
    getByteFrequencyData(arr) {
      const t = performance.now() / 1000;
      const beats = (t * p.bpm) / 60;
      const kick = Math.exp(-((beats % 1) * 7.5));
      const hat = Math.exp(-(((beats * 4) % 1) * 12));
      const swell = 0.72 + 0.28 * Math.sin(t * 0.8);
      for (let i = 0; i < arr.length; i++) {
        const hz = i * binHz;
        let e;
        if (hz < 150) e = p.low * (0.34 + 0.8 * kick);
        else if (hz < 2600)
          e = p.mid * (0.34 + 0.5 * kick + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 0.013)));
        else e = p.high * (0.3 + 0.75 * hat) + p.air * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 0.006));
        const v = e * swell * 240;
        arr[i] = v > 255 ? 255 : v < 0 ? 0 : v;
      }
    },
    getByteTimeDomainData(arr) {
      const t = performance.now() / 1000;
      const beats = (t * p.bpm) / 60;
      const kick = Math.exp(-((beats % 1) * 7.5));
      for (let i = 0; i < arr.length; i++) {
        const s = Math.sin((i / arr.length) * Math.PI * 6 + t * 9) * (0.22 + 0.55 * kick);
        arr[i] = 128 + s * 110;
      }
    },
  };
}

/* ---------------------------------------------------------- backdrop runs */

function BackdropRun({ items, pattern }) {
  const canvasRef = useRef(null);
  const cdRef = useRef(null);
  const [metrics, setMetrics] = useState({
    level: 0.05,
    bass: 0,
    beat: 0,
    snare: 0,
    high: 0,
    melody: 0,
    micro: 0,
    flux: 0,
    beatCount: 0,
    energy: 0.4,
    bpm: 0,
  });

  useEffect(() => {
    const engine = new PixelVisualizer(canvasRef.current, cdRef.current);
    engine.setAnalyser(makeMockAnalyser(pattern));
    engine.setMode('live');

    let frames = 0;
    let contextLost = 0;
    const onLost = () => {
      contextLost += 1;
    };
    document.addEventListener('webglcontextlost', onLost, true);

    const pump = window.setInterval(() => {
      const s = engine.stats();
      if (s) setMetrics(s);
    }, 18);

    let raf = 0;
    const tick = () => {
      frames += 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const done = window.setTimeout(() => {
      const s = engine.stats();
      window.__TEST_DONE = {
        frames,
        beats: s ? s.beatCount : 0,
        energy: s ? Number(s.energy.toFixed(3)) : 0,
        bpm: s ? Math.round(s.bpm) : 0,
        contextLost,
        canvases: document.querySelectorAll('canvas').length,
      };
    }, DURATION);

    return () => {
      window.clearInterval(pump);
      window.clearTimeout(done);
      cancelAnimationFrame(raf);
      document.removeEventListener('webglcontextlost', onLost, true);
      engine.destroy();
    };
  }, [pattern]);

  const many = items.length > 1;
  const cellStyle = many
    ? { position: 'relative', overflow: 'hidden', outline: '1px solid #123' }
    : { position: 'absolute', inset: 0 };

  return (
    <div style={{ position: 'absolute', inset: 0, background: '#05060c' }}>
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
      <canvas ref={cdRef} style={{ display: 'none' }} />
      <div
        style={
          many
            ? {
                position: 'absolute',
                inset: 0,
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gridTemplateRows: 'repeat(5, 1fr)',
              }
            : { position: 'absolute', inset: 0 }
        }
      >
        {items.map((item) => (
          <div key={item.id} style={cellStyle}>
            <div className="custom-backdrop">
              <ReactiveBackdrop item={item} metrics={metrics} isLive />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ engine suite */

const sleep = (ms) => new Promise((r) => window.setTimeout(r, ms));

async function runEngineSuite() {
  const results = [];
  const add = (name, ok, err) => results.push({ name, ok: Boolean(ok), err: ok ? '' : String(err || '') });

  /* ---- visualizer styles × palettes ---- */
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;';
  document.body.appendChild(canvas);
  const cd = document.createElement('canvas');
  const engine = new PixelVisualizer(canvas, cd);
  engine.setAnalyser(makeMockAnalyser('edm'));
  engine.setMode('live');

  const hashes = new Map();
  for (const item of itemsOfType('viz')) {
    try {
      engine.setVisualStyle(item.style, item.palette);
      await sleep(260);
      const s = engine.stats();
      const ctx = canvas.getContext('2d');
      const size = Math.min(240, Math.floor(Math.min(canvas.width, canvas.height) * 0.55));
      const x0 = Math.floor(canvas.width / 2 - size / 2);
      const y0 = Math.floor(canvas.height / 2 - size / 2);
      const px = ctx.getImageData(x0, y0, size, size).data;
      let lit = 0;
      let hash = 2166136261;
      for (let i = 0; i < px.length; i += 4) {
        if (px[i + 3] > 8) lit += 1;
        if (i % 68 === 0) {
          hash ^= px[i] + px[i + 1] * 3 + px[i + 2] * 7;
          hash = Math.imul(hash, 16777619);
        }
      }
      hashes.set(item.id, hash >>> 0);
      const ok =
        engine.vizStyle === item.style &&
        engine.vizPalette === item.palette &&
        Number.isFinite(s.level) &&
        Number.isFinite(s.energy) &&
        lit > 100;
      add(`viz:${item.id}`, ok, `style=${engine.vizStyle} lit=${lit}`);
    } catch (err) {
      add(`viz:${item.id}`, false, err);
    }
  }
  const distinct = new Set(hashes.values()).size;
  add('viz:distinct-styles', distinct >= 10, `only ${distinct}/${hashes.size} distinct renders`);
  add('viz:beats', engine.stats().beatCount >= 3, `beats=${engine.stats().beatCount}`);
  engine.destroy();

  /* ---- cd art (schemes + stripe/rings/check/vortex patterns) ---- */
  for (const item of itemsOfType('cd')) {
    try {
      const { data, size } = generateCdArt(96, item.scheme || null);
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) opaque += 1;
      const disc = cdArtCanvas(item.scheme || null, 64);
      const ok = size === 96 && opaque > 96 * 96 * 0.5 && disc.width === 64;
      add(`cd:${item.id}`, ok, `opaque=${opaque}`);
    } catch (err) {
      add(`cd:${item.id}`, false, err);
    }
  }

  /* ---- shop shots (3 carousel images per item, every category) ---- */
  for (const item of ITEMS) {
    try {
      const shots = itemShots(item);
      const ok = shots.length === 3 && shots.every((s) => typeof s === 'string' && s.length > 120);
      add(`shots:${item.id}`, ok, `len=${shots.map((s) => (s || '').length).join('/')}`);
    } catch (err) {
      add(`shots:${item.id}`, false, err);
    }
  }

  /* ---- catalog sanity: 10+ per category, descriptions everywhere ---- */
  for (const t of ['cd', 'blob', 'viz', 'bg']) {
    const n = itemsOfType(t).length;
    add(`count:${t}`, n >= 10, `${n} items`);
  }
  add(
    'catalog:descriptions',
    ITEMS.every((i) => typeof i.desc === 'string' && i.desc.length > 15),
    'missing desc'
  );
  add(
    'catalog:backgrounds',
    itemsOfType('bg').filter((i) => i.component).length >= 10,
    `${itemsOfType('bg').filter((i) => i.component).length} component backgrounds`
  );

  /* ---- blob shape variants (WebGL) ---- */
  await sleep(900);
  const orbCanvases = document.querySelectorAll('#orb-row canvas');
  add('orb:mounted', orbCanvases.length >= 4, `${orbCanvases.length} canvases`);

  window.__TEST_RESULTS = results;
  window.__TEST_DONE = true;
}

function EngineSuite() {
  useEffect(() => {
    runEngineSuite().catch((err) => {
      window.__TEST_RESULTS = [{ name: 'suite', ok: false, err: String(err && err.stack ? err.stack : err) }];
      window.__TEST_DONE = true;
    });
  }, []);

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div
        id="orb-row"
        style={{ position: 'absolute', left: 12, bottom: 12, display: 'flex', gap: 14 }}
      >
        {['orb', 'plasma', 'ring', 'jelly'].map((v) => (
          <SignalOrb key={v} variant={v} state="speaking" level={0.55} size={120} followPointer={false} />
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- shop suite */

function ShopRun() {
  const [wallet, setWallet] = useState({ credits: 200, songsPlayed: 3 });
  const [owned, setOwned] = useState(['cd-classic', 'blob-og', 'viz-classic', 'bg-cyan']);
  const [equipped, setEquipped] = useState({
    cd: 'cd-classic',
    blob: 'blob-og',
    viz: 'viz-classic',
    bg: 'bg-cyan',
  });
  const [metrics, setMetrics] = useState({
    level: 0.2,
    bass: 0.3,
    beat: 0.4,
    snare: 0.1,
    high: 0.2,
    melody: 0.3,
    micro: 0.1,
    flux: 0.1,
    beatCount: 0,
    energy: 0.6,
    bpm: 120,
  });

  useEffect(() => {
    let beats = 0;
    const id = window.setInterval(() => {
      beats += 1;
      setMetrics((m) => ({
        ...m,
        beatCount: beats,
        beat: beats % 2 === 0 ? 0.9 : 0.2,
        level: 0.25 + 0.3 * Math.abs(Math.sin(beats)),
        energy: 0.55,
      }));
    }, 420);
    window.__TEST_DONE = true;
    return () => window.clearInterval(id);
  }, []);

  const onBuy = (item) => {
    setWallet((w) => (w.credits < item.cost ? w : { ...w, credits: w.credits - item.cost }));
    setOwned((o) => (o.includes(item.id) ? o : [...o, item.id]));
    setEquipped((e) => ({ ...e, [item.type]: item.id }));
  };
  const onEquip = (item) => setEquipped((e) => ({ ...e, [item.type]: item.id }));

  return (
    <MarketModal
      wallet={wallet}
      owned={owned}
      equipped={equipped}
      onBuy={onBuy}
      onEquip={onEquip}
      onClose={() => {}}
      metrics={metrics}
      isLive
    />
  );
}

/* ------------------------------------------------------------------- root */

function Root() {
  if (SUITE === 'engine') return <EngineSuite />;
  if (SUITE === 'shop') return <ShopRun />;

  const items =
    BG === 'all'
      ? ITEMS.filter((i) => i.component)
      : ITEMS.filter((i) => i.component === BG);

  if (!items.length) {
    window.__TEST_DONE = { error: `unknown bg: ${BG}` };
    return <div style={{ color: '#f66', padding: 20 }}>unknown bg: {BG}</div>;
  }
  return <BackdropRun items={items} pattern={PATTERN} />;
}

createRoot(document.getElementById('root')).render(<Root />);
