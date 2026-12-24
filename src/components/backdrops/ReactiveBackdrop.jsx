/**
 * ReactiveBackdrop — bridges the visualizer engine to the marketplace
 * backdrop components.
 *
 *  - NO pointer / touch / click input ever reaches the component
 *    (every interactivity flag is forced off per component below).
 *  - Engine stats (beat, snare, high, melody, micro, level, energy)
 *    are exponentially smoothed on a rAF loop so every transition is
 *    butter, independent of React's render cadence.
 *  - Every beat re-seeds a spatial "slot" so beats land in different
 *    places: angles, origins, spins and channel emphasis rotate with
 *    the beat index instead of always pulsing the same knob.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BACKDROPS } from './index';

/* ------------------------------------------------------------- smoothing */

const CHANNELS = ['level', 'beat', 'snare', 'high', 'melody', 'micro', 'energy'];
const TAU_FAST = 0.055; // beat/snare punch
const TAU_SLOW = 0.14; // everything else
const PUSH_MS = 33; // how often we hand new values to React

const hash32 = (n) => {
  let x = (n + 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
};

/** Deterministic 0..1 from a seed + channel index (per-beat variety). */
const rnd = (seed, k) => ((hash32(seed + k * 7919) >>> 8) & 0xffffff) / 0xffffff;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/* --------------------------------------------- input isolation (per comp)
 *
 * Each component only understands its own flags — passing unknown flags
 * would leak onto the DOM through `...rest`, so they stay per-component.
 */

const OFF = {
  Ferrofluid: { mouseInteraction: false, clickPulse: false },
  DotGrid: { mouseInteraction: false, clickShock: false },
  DotField: { interactive: false, holdToZoom: false },
  Ballpit: { followCursor: false, grab: false, clickEffect: 'none' },
  MagicRings: { followMouse: false, clickBurst: false, parallax: 0 },
  MicroSlats: { interactive: false },
  NeonGlyphs: { mouseInteraction: false, burstOnClick: false },
  AcidSquares: { mouseInteraction: false, pulseOnClick: false },
  LiquidChrome: { interactive: false },
  Lightfall: { mouseInteraction: false, holdToWarp: false },
};

const ON = {
  Ferrofluid: { mouseInteraction: true, clickPulse: true },
  DotGrid: { mouseInteraction: true, clickShock: true },
  DotField: { interactive: true, holdToZoom: true },
  Ballpit: { followCursor: true, grab: true, clickEffect: 'burst' },
  MagicRings: { followMouse: true, clickBurst: true, parallax: 0.2 },
  MicroSlats: { interactive: true },
  NeonGlyphs: { mouseInteraction: true, burstOnClick: true },
  AcidSquares: { mouseInteraction: true, pulseOnClick: true },
  LiquidChrome: { interactive: true },
  Lightfall: { mouseInteraction: true, holdToWarp: true },
};

/* --------------------------------------------------- per-component mapping
 *
 * s    — smoothed view { level, beat, snare, high, melody, micro, energy,
 *        seedAngle, kick, slot, slotSel, seed, breath }
 * base — the catalog item's colour/shape configuration
 *
 * Spread order is always: base → computed → OFF, so the reactive values
 * win over static config and the isolation flags can never be overridden.
 */

const MAP = {
  /* black liquid metal — spikes rise on kicks, swirl follows melody */
  Ferrofluid: (s, base) => ({
    ...base,
    speed: 0.32 + s.energy * 0.5 + s.melody * 0.45 + s.beat * 0.7,
    spikeHeight: 0.65 + s.beat * 1.55 + s.snare * 0.6 + s.kick * 0.5 * s.slotSel,
    turbulence: 0.5 + s.melody * 1.1 + s.high * 0.5,
    magnetism: 0.85 + s.beat * 1.35 + s.kick * 0.6,
    brightness: 0.85 + s.beat * 0.5 + s.level * 0.35,
    fluidity: 0.45 + s.micro * 0.45,
    tilt: 46 + Math.cos(s.seedAngle) * 9,
    ...OFF.Ferrofluid,
  }),

  /* dot mesh — shockwaves on every beat + interactive hover/click pop */
  DotGrid: (s, base, io) => ({
    ...base,
    swell: 0.48 + s.beat * 1.75 + s.snare * 0.55 + s.kick * 0.45,
    stretch: 0.38 + s.snare * 0.95 + s.micro * 0.45,
    glow: 0.42 + s.level * 0.85 + s.beat * 0.75,
    strength: 0.95 + s.energy * 0.65,
    beatTrigger: s.beatPulse,
    paused: false,
    ...io.DotGrid,
  }),

  /* lensed dot field — continuous wave + beat surge + interactive lens & click pop */
  DotField: (s, base, io) => ({
    ...base,
    waveAmplitude: 5 + s.beat * 16 + s.melody * 9 + s.kick * 7,
    glowIntensity: 0.65 + s.beat * 1.25 + s.level * 0.45,
    sparkle: s.high > 0.3 || s.beat > 0.42 || s.breath > 0.65,
    speed: 0.75 + s.energy * 0.85 + s.melody * 0.45,
    twist: (base.twist ?? 0) + Math.sin(s.seedAngle) * 16,
    gradientAngle: (base.gradientAngle ?? 135) + (s.seedAngle * 180) / Math.PI,
    ...io.DotField,
  }),

  /* physics ball pit — buoyant balls that bounce on beats + interactive grab/burst */
  Ballpit: (s, base, io) => ({
    ...base,
    gravity: 0.18 + s.energy * 0.24,
    drift: 0.85 + s.melody * 1.65 + s.micro * 1.1 + s.beat * 0.9,
    lightIntensity: 0.95 + s.beat * 1.6 + s.kick * 0.6,
    exposure: 0.95 + s.level * 0.55,
    bounce: 0.9 + s.beat * 0.08,
    beatTrigger: s.beatPulse,
    ...io.Ballpit,
  }),

  /* concentric neon rings — expansion + spin re-roll on every beat */
  MagicRings: (s, base) => ({
    ...base,
    speed: 0.5 + s.energy * 0.7 + s.beat * 1.1,
    glow: 0.7 + s.beat * 1.5 + s.level * 0.45,
    expansion: 0.06 + s.beat * 0.22 + s.snare * 0.1,
    spin: (rnd(s.seed, 3) > 0.5 ? 1 : -1) * (0.25 + s.beat * 1.15 + s.energy * 0.4),
    lineThickness: 1.7 + s.snare * 2.1,
    ...OFF.MagicRings,
  }),

  /* wave of slats — swell/travel re-aimed per beat */
  MicroSlats: (s, base) => ({
    ...base,
    speed: (base.speed ?? 1) * (0.55 + s.energy * 0.85 + s.beat * 0.75),
    chop: (base.chop ?? 0.5) + s.beat * 0.6 + s.snare * 0.3,
    stretch: (base.stretch ?? 0.5) + s.micro * 0.55,
    glint: (base.glint ?? 0.5) + s.high * 1.15 + s.beat * 0.55,
    trail: 1.3 + s.melody * 0.7,
    lean: Math.sin(s.seedAngle) * 0.7 * (0.4 + s.energy),
    ...OFF.MicroSlats,
  }),

  /* falling glyph matrix — scramble bursts on snare/kick */
  NeonGlyphs: (s, base) => ({
    ...base,
    speed: 0.1 + s.energy * 0.22 + s.beat * 0.34,
    flicker: 0.32 + s.beat * 0.62,
    scramble: 0.3 + s.snare * 1.5 + s.kick * 0.9 * (0.5 + s.energy),
    glow: 0.6 + s.beat * 1.25 + s.level * 0.45,
    density: 0.08 + s.level * 0.13 + s.beat * 0.06,
    brightness: 0.9 + s.beat * 0.5,
    trails: 0.25 + s.micro * 0.4,
    ...OFF.NeonGlyphs,
  }),

  /* glossy tile floor — undulating waves + pulse ripples + interactive click/hover */
  AcidSquares: (s, base, io) => ({
    ...base,
    waves: 0.85 + s.energy * 0.6 + s.melody * 0.5,
    speed: 0.65 + s.energy * 0.75 + s.melody * 0.45,
    pulse: 0.85 + s.beat * 2.0 + s.kick * 0.55,
    pulseSpeed: 0.55 + s.beat * 0.9,
    pulseSpacing: 0.75,
    pulseOrigin: 'random',
    brightness: 0.95 + s.beat * 0.5 + s.level * 0.25,
    gloss: 0.55 + s.high * 0.45,
    ...io.AcidSquares,
  }),

  /* molten chrome — amplitude surges with the kick */
  LiquidChrome: (s, base) => ({
    ...base,
    speed: 0.15 + s.energy * 0.32 + s.beat * 0.38,
    amplitude: 0.24 + s.beat * 0.55 + s.melody * 0.28,
    exposure: 0.9 + s.level * 0.55,
    thickness: 1 + s.beat * 0.55,
    ...OFF.LiquidChrome,
  }),

  /* falling light streaks — how much falls (density/count/length) and
     how fast (speed) are both ridden by the track */
  Lightfall: (s, base) => ({
    ...base,
    speed: 0.24 + s.energy * 0.55 + s.beat * 0.5 + s.melody * 0.3,
    density: 0.42 + s.level * 0.55 + s.beat * 0.28,
    streakCount: Math.round(
      clamp((base.streakCount ?? 2) - 1 + s.beat * 4.5 + s.energy * 3.5 + s.kick * 2.5, 1, 16)
    ),
    streakLength: (base.streakLength ?? 1) * (0.85 + s.melody * 0.7 + s.beat * 0.5),
    streakWidth: (base.streakWidth ?? 0.8) * (0.9 + s.snare * 0.6),
    glow: 0.8 + s.beat * 1.35 + s.level * 0.45,
    headGlow: 0.5 + s.beat * 0.5,
    bloom: 0.3 + s.beat * 0.55 + s.level * 0.25,
    twinkle: 0.3 + s.high * 0.6,
    backgroundGlow: 0.08 + s.level * 0.25,
    ...OFF.Lightfall,
  }),
};

/* ------------------------------------------------------------- component */

function idleView() {
  return {
    level: 0.12,
    beat: 0,
    snare: 0,
    high: 0,
    melody: 0.06,
    micro: 0.04,
    energy: 0.4,
    seedAngle: 0,
    kick: 0,
    slotSel: 1,
    slot: 0,
    seed: 1,
    breath: 0.5,
    beatPulse: 0,
  };
}

export default function ReactiveBackdrop({ item, metrics, isLive = false, interactive = true, className = '', style }) {
  const Component = item ? BACKDROPS[item.component] : null;
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;
  const liveRef = useRef(isLive);
  liveRef.current = isLive;

  const [view, setView] = useState(idleView);
  const viewRef = useRef(view);
  const pushRef = useRef(0);

  useEffect(() => {
    if (!Component) return undefined;
    const cur = { ...idleView() };
    let last = 0;
    let lastBeat = -1;
    let kickAt = -1e9;
    let raf = 0;

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;

      const m = metricsRef.current || {};
      const live = liveRef.current;

      /* per-beat re-seed: each hit picks a fresh place / direction */
      const bc = m.beatCount || 0;
      if (bc !== lastBeat) {
        lastBeat = bc;
        const h = hash32(bc + 1);
        cur.seed = h;
        cur.slot = bc % 3;
        cur.seedAngle = (((h >>> 8) & 0xffff) / 0xffff) * Math.PI * 2;
        kickAt = now;
        if (bc > 0) cur.beatPulse += 1;
      }
      // gentle ambient pulse every ~2.4s when idle so DotGrid / Ballpit stay alive
      if (!live && now - kickAt > 2400) {
        kickAt = now;
        cur.beatPulse += 1;
      }
      const sinceBeat = now - kickAt;
      const kickTarget = sinceBeat < 420 ? Math.exp(-sinceBeat / 150) : 0;
      cur.kick += (kickTarget - cur.kick) * (kickTarget > cur.kick ? 0.55 : 1 - Math.exp(-dt / 0.12));

      /* channel smoothing — fast attack on transient, slow release */
      const breath = 0.5 + 0.5 * Math.sin(now * 0.0016 + (cur.seed % 100) * 0.06);
      cur.breath += (breath - cur.breath) * (1 - Math.exp(-dt / 0.45));

      for (const ch of CHANNELS) {
        const raw = Number.isFinite(m[ch]) ? m[ch] : 0;
        const target = ch === 'level' && !live ? 0.1 + 0.09 * cur.breath : raw;
        const tau = ch === 'beat' || ch === 'snare' ? TAU_FAST : TAU_SLOW;
        cur[ch] += (target - cur[ch]) * (1 - Math.exp(-dt / tau));
      }
      if (!live) {
        cur.beat = Math.max(cur.beat, 0.05 * cur.breath);
        cur.energy = Math.max(cur.energy, 0.35);
      }

      /* which channel the beat emphasises rotates with the beat index —
         some hits swell, some stretch, some strobe */
      cur.slotSel = 0.6 + 0.4 * ((cur.slot + 1) / 3);

      if (now - pushRef.current >= PUSH_MS) {
        pushRef.current = now;
        const prev = viewRef.current;
        let moved = false;
        for (const k in cur) {
          if (Math.abs(cur[k] - prev[k]) > 0.004) {
            moved = true;
            break;
          }
        }
        if (moved) {
          viewRef.current = { ...cur };
          setView(viewRef.current);
        }
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [Component]);

  const props = useMemo(() => {
    if (!Component) return null;
    const io = interactive ? ON : OFF;
    const map = MAP[item.component] || ((s, base) => ({ ...base, ...io.DotGrid }));
    return map(view, item.base || {}, io);
  }, [Component, item, view, interactive]);

  if (!Component) return null;
  return (
    <div className={`custom-backdrop__host ${className}`.trim()} style={style} aria-hidden="true">
      <Component {...props} />
    </div>
  );
}
