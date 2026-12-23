import { generateCdPixels } from './cdPixels.js';
import { hueFor, paletteSat } from './palettes.js';

export const PIXEL_SCALE = 3;
export const BAR_COUNT = 64;
const TAU = Math.PI * 2;
const BLOCK = 2; // low-res px per equalizer block
const STEP = 3; // block + 1px gap

/**
 * Offscreen low-resolution (PIXEL_SCALE = 3) retro pixel renderer.
 * Draws the rotating CD, the 64-bar radial equalizer, sparks and shockwaves.
 */
export class PixelVisualizer {
  constructor(canvas, cdCanvas = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.cdCanvas = cdCanvas;
    this.cdCtx = cdCanvas ? cdCanvas.getContext('2d', { alpha: true }) : null;
    this.analyser = null;
    this.freq = null;
    this.timeData = null;
    this.mode = 'ambient';
    this.colorPhase = 0;
    this.angle = 0;
    this.smooth = new Float32Array(BAR_COUNT);
    this.values = new Float32Array(BAR_COUNT);
    this.bandAvg = new Float32Array(BAR_COUNT / 2);
    this.bandAvg.fill(0.16);
    this.bandPeak = new Float32Array(BAR_COUNT / 2);
    this.bandPeak.fill(0.28);
    this.prevBand = new Float32Array(BAR_COUNT / 2);
    this.sparks = [];
    this.rings = [];
    this.subAvg = 0.18;
    this.midAvg = 0.15;
    this.highAvg = 0.12;
    this.subPeak = 0.3;
    this.midPeak = 0.25;
    this.highPeak = 0.22;
    this.rmsAvg = 0.08;
    this.bassEnv = 0;
    this.beatPulse = 0;
    this.snarePulse = 0;
    this.highPulse = 0;
    this.melodyLevel = 0;
    this.microPulse = 0;
    this.flux = 0;
    this.beatCount = 0;
    this.lastBeatAt = -1000;
    this.level = 0;
    // genre adaptation: 0 = slow/melodic (ballad, ambient, jazz),
    // 1 = high-beat (EDM, DnB, trap). Drives envelopes, bar smoothing,
    // hue drift, CD spin and every backdrop speed in the app.
    this.energy = 0.42;
    this.bpm = 0;
    this.bpmTarget = 0;
    this.onsets = [];
    this.lastOnsetAt = -1000;
    this._tempoAt = 0;
    this.lastRing = -1000;
    this.cdSource = null;
    this.cdNative = null;
    this.vizStyle = 'classic';
    this.vizPalette = 'rainbow';
    this.sprite = document.createElement('canvas');
    this.w = 1;
    this.h = 1;
    this.cx = 0;
    this.cy = 0;
    this.R = 1;
    this.cdR = 40;
    this.gap = 4;
    this.barMax = 60;
    this.fps = 60;
    this.peak = 0;
    this._frames = 0;
    this._fpsAt = 0;
    this._last = 0;
    this._raf = 0;
    this._alive = true;
    this._onResize = () => this.resize();
    this._loop = this._loop.bind(this);
    window.addEventListener('resize', this._onResize);
    this.resize();
    this._raf = requestAnimationFrame(this._loop);
  }

  /* ---------------------------------------------------------- lifecycle */

  destroy() {
    this._alive = false;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    this.analyser = null;
    this.freq = null;
    this.timeData = null;
  }

  setAnalyser(analyser) {
    this.analyser = analyser || null;
    this.freq = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    this.timeData = analyser ? new Uint8Array(analyser.fftSize) : null;
  }

  setMode(mode) {
    this.mode = mode === 'live' ? 'live' : 'ambient';
  }

  /**
   * Clears the rolling analysis state so a newly selected track is judged on
   * its own loudness/tempo within a couple of frames instead of inheriting the
   * previous track's AGC ceiling and BPM estimate (e.g. loud EDM -> quiet piano).
   * Bar heights are kept so the rings morph instead of snapping to zero.
   */
  resetAnalysis() {
    this.bandAvg.fill(0.16);
    this.bandPeak.fill(0.28);
    this.prevBand.fill(0);
    this.subAvg = 0.18;
    this.midAvg = 0.15;
    this.highAvg = 0.12;
    this.rmsAvg = 0.08;
    this.subPeak = 0.3;
    this.midPeak = 0.25;
    this.highPeak = 0.22;
    this.onsets.length = 0;
    this.bpm = 0;
    this.bpmTarget = 0;
    this.energy = 0.42;
    this._tempoAt = 0;
    this.lastOnsetAt = -1000;
    this.lastBeatAt = -1000;
    this.lastRing = -1000;
    this.beatPulse = 0;
    this.snarePulse = 0;
    this.highPulse = 0;
    this.microPulse = 0;
    this.melodyLevel = 0;
    this.flux = 0;
    this.level = 0;
    this.bassEnv = 0;
    this.sparks.length = 0;
    this.rings.length = 0;
  }

  setCdSource(source) {
    this.cdSource = source || null;
    this.rebuildSprite();
  }

  stats() {
    return {
      fps: this.fps,
      peak: this.peak,
      level: this.level,
      bass: this.bassEnv,
      beat: this.beatPulse,
      snare: this.snarePulse,
      high: this.highPulse,
      melody: this.melodyLevel,
      micro: this.microPulse,
      flux: this.flux,
      beatCount: this.beatCount,
      energy: this.energy,
      bpm: this.bpm,
      mode: this.mode,
    };
  }

  /* --------------------------------------------------------------- layout */

  resize() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const w = Math.max(1, Math.floor(vw / PIXEL_SCALE));
    const h = Math.max(1, Math.floor(vh / PIXEL_SCALE));
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${vw}px`;
    this.canvas.style.height = `${vh}px`;
    this.ctx.imageSmoothingEnabled = false;

    if (this.cdCanvas && this.cdCtx) {
      this.cdCanvas.width = w;
      this.cdCanvas.height = h;
      this.cdCanvas.style.width = `${vw}px`;
      this.cdCanvas.style.height = `${vh}px`;
      this.cdCtx.imageSmoothingEnabled = false;
    }

    this.cx = Math.round(w / 2);
    this.cy = Math.round(h / 2);
    this.R = Math.min(w, h) / 2;
    this.cdR = Math.max(18, Math.min(46, Math.round(this.R * 0.22)));
    this.gap = Math.max(6, Math.round(this.cdR * 0.36));
    const budget = this.R - 6 - (this.cdR + this.gap);
    this.barMax = Math.max(22, Math.round(budget * 0.92));
    this.rebuildSprite();
  }

  procedural() {
    if (!this.cdNative) {
      const { data, size } = generateCdPixels(128);
      const cv = document.createElement('canvas');
      cv.width = size;
      cv.height = size;
      cv.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
      this.cdNative = cv;
    }
    return this.cdNative;
  }

  rebuildSprite() {
    const disp = this.cdR * 2 + 6;
    const s = this.sprite;
    if (s.width !== disp) {
      s.width = disp;
      s.height = disp;
    }
    const c = s.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, disp, disp);
    const src = this.cdSource || this.procedural();
    c.drawImage(src, 0, 0, src.width, src.height, 0, 0, disp, disp);
  }

  /* ----------------------------------------------------------- data input */

  readLive(now, dt = 1 / 60) {
    const out = this.values;
    if (!this.analyser || !this.freq) return this.readAmbient(now);
    this.analyser.getByteFrequencyData(this.freq);

    // Time-domain instantaneous RMS & micro-transient detection (catches quiet plucks, vocals, breaths)
    let waveRms = 0;
    if (this.timeData) {
      this.analyser.getByteTimeDomainData(this.timeData);
      let sq = 0;
      const tLen = this.timeData.length;
      for (let i = 0; i < tLen; i += 2) {
        const s = (this.timeData[i] - 128) / 128;
        sq += s * s;
      }
      waveRms = Math.sqrt(sq / (tLen / 2));
    }

    const n = this.freq.length;
    const half = BAR_COUNT / 2;
    const sr = this.analyser.context?.sampleRate || 44100;
    const binHz = sr / (this.analyser.fftSize || 2048);

    const bandEnergy = (loHz, hiHz) => {
      const lo = Math.max(0, Math.floor(loHz / binHz));
      const hi = Math.min(n - 1, Math.max(lo, Math.ceil(hiHz / binHz)));
      let sum = 0;
      let peakBin = 0;
      for (let b = lo; b <= hi; b++) {
        const v = this.freq[b] / 255;
        sum += v;
        if (v > peakBin) peakBin = v;
      }
      const mean = sum / Math.max(1, hi - lo + 1);
      return mean * 0.6 + peakBin * 0.4;
    };

    // 4 genre-agnostic musical bands: Sub/Kick, Warmth/Vocals, Presence/Lead, Air/Sparkle
    const sub = bandEnergy(30, 140);
    const warmth = bandEnergy(140, 1000);
    const presence = bandEnergy(1000, 4200);
    const high = bandEnergy(4200, 15500);
    const mid = warmth * 0.55 + presence * 0.45;

    // Dual-timescale Automatic Gain Control (AGC):
    // Fast baseline (~200ms) for onset flux + slow rolling ceiling (~2.8s) so quiet acoustic & loud trap both use full range
    const avgAlpha = 1 - Math.exp(-dt / 0.2);
    const peakDecay = Math.exp(-dt / 2.8);

    this.subAvg += (sub - this.subAvg) * avgAlpha;
    this.midAvg += (mid - this.midAvg) * avgAlpha;
    this.highAvg += (high - this.highAvg) * avgAlpha;
    this.rmsAvg += (waveRms - this.rmsAvg) * avgAlpha;

    this.subPeak = Math.max(sub, this.subPeak * peakDecay, 0.14);
    this.midPeak = Math.max(mid, this.midPeak * peakDecay, 0.12);
    this.highPeak = Math.max(high, this.highPeak * peakDecay, 0.1);

    // Normalized per-band levels [0..1] adapted to the current track's loudness
    const normSub = Math.min(1, sub / this.subPeak);
    const normMid = Math.min(1, mid / this.midPeak);
    const normHigh = Math.min(1, high / this.highPeak);

    // AGC-scaled positive spectral flux (catches both subtle acoustic attacks and heavy 808 kicks)
    const subFlux = Math.max(0, sub - this.subAvg * 1.02) / Math.max(0.16, this.subPeak);
    const midFlux = Math.max(0, mid - this.midAvg * 1.03) / Math.max(0.14, this.midPeak);
    const highFlux = Math.max(0, high - this.highAvg * 1.04) / Math.max(0.12, this.highPeak);
    const rmsFlux = Math.max(0, waveRms - this.rmsAvg * 1.03) / Math.max(0.06, this.rmsAvg + 0.04);

    const kick = Math.min(1, subFlux * 3.8 + rmsFlux * 0.45);
    const snare = Math.min(1, midFlux * 3.6 + rmsFlux * 0.35);
    const hat = Math.min(1, highFlux * 3.4);

    // Genre-adaptive envelope snap: slow ballads get long, creamy decays so the
    // visuals glide; high-beat tracks get instant, punchy transients.
    const e = this.energy;
    const snap = 0.5 + e * 0.5;

    // Beat-bounce envelopes: instant attack, decay tuned to the track's tempo
    if (kick > this.beatPulse) this.beatPulse = kick;
    else this.beatPulse *= Math.exp(-dt * (6.0 + 9.5 * e));

    if (snare > this.snarePulse) this.snarePulse = snare;
    else this.snarePulse *= Math.exp(-dt * (7.0 + 8.0 * e));

    if (hat > this.highPulse) this.highPulse = hat;
    else this.highPulse *= Math.exp(-dt * (8.0 + 8.0 * e));

    // Smooth melody/vocal body level (so quiet sustained notes & vocals always breathe visibly)
    const melodyTarget = Math.min(1, normMid * 0.65 + normHigh * 0.2 + normSub * 0.15);
    this.melodyLevel += (melodyTarget - this.melodyLevel) * (1 - Math.exp(-dt * (6.0 + 4.0 * e)));

    if (kick > 0.3 || (snare > 0.48 && rmsFlux > 0.25)) {
      if (now - this.lastBeatAt > 170) {
        this.lastBeatAt = now;
        this.beatCount += 1;
      }
      // onset candidate for tempo estimation (separate, tighter guard)
      if (now - this.lastOnsetAt > 145) {
        this.lastOnsetAt = now;
        this.onsets.push(now);
        if (this.onsets.length > 24) this.onsets.shift();
      }
    }
    this.updateEnergy(now, dt);

    // Logarithmic 32-band mirrored equalizer (32Hz -> 15kHz) with per-band AGC + frame-to-frame micro-flux
    const minFreq = 32;
    const maxFreq = Math.min(15000, sr * 0.46);
    const ratio = maxFreq / minFreq;
    let peak = 0;
    let fluxSum = 0;
    let microSum = 0;
    const floorBase = 0.08 + this.melodyLevel * 0.1 * (1 - e);
    // slow tracks: bars ride the band level (calm, legato) — fast tracks: bars chase transients (frantic)
    const relW = 0.5 - 0.06 * e;
    const fluxW = 1.6 + 0.9 * e;
    const microW = 1.2 + 0.8 * e;
    const rise = 0.5 + 0.42 * e;
    const fall = 0.14 + 0.2 * e;

    for (let k = 0; k < half; k++) {
      const f0 = minFreq * Math.pow(ratio, k / half);
      const f1 = minFreq * Math.pow(ratio, (k + 1) / half);
      const b0 = Math.max(0, Math.floor(f0 / binHz));
      const b1 = Math.min(n - 1, Math.max(b0, Math.ceil(f1 / binHz)));
      let m = 0;
      for (let b = b0; b <= b1; b++) {
        const v = this.freq[b] / 255;
        if (v > m) m = v;
      }

      // Per-band AGC: adapts to both quiet ambient/classical and loud trap/EDM
      this.bandAvg[k] += (m - this.bandAvg[k]) * avgAlpha;
      this.bandPeak[k] = Math.max(m, this.bandPeak[k] * peakDecay, 0.12);
      const delta = Math.max(0, m - this.prevBand[k]);
      this.prevBand[k] = m;

      const bFlux = Math.max(0, m - this.bandAvg[k] * 0.94) / this.bandPeak[k];
      const bMicro = delta / this.bandPeak[k];
      fluxSum += bFlux;
      microSum += bMicro;

      const rel = Math.max(0, Math.min(1, (m - this.bandAvg[k] * 0.38) / Math.max(0.12, this.bandPeak[k] - this.bandAvg[k] * 0.38)));
      const zoneBoost =
        (k < 9
          ? this.beatPulse * 0.36
          : k < 21
            ? this.snarePulse * 0.28 + this.melodyLevel * 0.14
            : this.highPulse * 0.32 + bMicro * 1.4) * snap;
      const dance = Math.min(1, rel * relW + bFlux * fluxW + bMicro * microW + zoneBoost);

      const indices = [k, BAR_COUNT - 1 - k];
      for (const i of indices) {
        const target = Math.max(floorBase, Math.min(1, floorBase + dance * (1 - floorBase)));
        const prev = this.smooth[i];
        const next = target > prev ? prev + (target - prev) * rise : prev + (target - prev) * fall;
        this.smooth[i] = next;
        out[i] = next;
        peak = Math.max(peak, next);
      }
    }

    this.flux = Math.min(1, (fluxSum / half) * 2.8);
    const microTarget = Math.min(1, (microSum / half) * 5.2 + rmsFlux * 0.85);
    if (microTarget > this.microPulse) this.microPulse = microTarget;
    else this.microPulse *= Math.exp(-dt * (9.0 + 8.0 * e));

    const overall = normSub * 0.38 + normMid * 0.42 + normHigh * 0.2;
    this.level += (overall - this.level) * 0.38;
    this.peak = peak;
    this.bassEnv = Math.max(this.beatPulse, this.bassEnv * Math.exp(-dt * (5.5 + 5.5 * e)));
    return out;
  }

  /**
   * Estimates how "fast" the current music is (0 slow/melodic .. 1 high-beat)
   * from onset density + a rolling median inter-onset interval (BPM).
   * Everything downstream (hue drift, CD spin, backdrop speeds, bar smoothing)
   * reads this, so one ballad and one drum-and-bass track both look right.
   */
  updateEnergy(now, dt) {
    // onset activity: onsets per second over the last ~2.4s
    let recent = 0;
    for (let i = this.onsets.length - 1; i >= 0; i--) {
      if (now - this.onsets[i] < 2400) recent++;
      else break;
    }
    const activity = Math.min(1, recent / 2.4 / 4.2);

    // rolling-median BPM (recomputed a few times a second, cheap on <=12 intervals)
    if (this.onsets.length >= 5 && now - this._tempoAt > 420) {
      this._tempoAt = now;
      const iv = [];
      for (let i = Math.max(1, this.onsets.length - 12); i < this.onsets.length; i++) {
        const d = this.onsets[i] - this.onsets[i - 1];
        if (d >= 230 && d <= 2200) iv.push(d);
      }
      if (iv.length >= 3) {
        iv.sort((a, b) => a - b);
        let bpm = 60000 / iv[Math.floor(iv.length / 2)];
        while (bpm < 62) bpm *= 2;
        while (bpm > 190) bpm /= 2;
        this.bpm = Math.round(bpm);
        this.bpmTarget = Math.min(1, Math.max(0, (bpm - 62) / (175 - 62)));
      }
    }

    const target = Math.min(1, 0.6 * this.bpmTarget + 0.4 * activity);
    // ~1.1s time constant: adapts within a bar, never twitches frame-to-frame
    this.energy += (Math.max(0.05, target) - this.energy) * (1 - Math.exp(-dt / 1.1));
  }

  readAmbient(now) {
    const out = this.values;
    const t = now * 0.001;
    // Lively rhythmic wave so the rainbow bars and SignalOrb dance in sync on Home
    const beatWave = Math.pow(0.5 + 0.5 * Math.sin(t * 2.8), 2.2);
    const swell = 0.5 + 0.5 * Math.sin(t * 1.15 + 0.9);
    const shimmer = 0.5 + 0.5 * Math.sin(t * 4.4 + 0.4);
    let peak = 0;
    for (let i = 0; i < BAR_COUNT; i++) {
      const a = (i / BAR_COUNT) * TAU;
      const wave1 = 0.5 + 0.5 * Math.sin(t * 2.4 + a * 3);
      const wave2 = 0.5 + 0.5 * Math.sin(-t * 1.55 + a * 5 + 1.2);
      const target = 0.12 + (0.16 + 0.34 * beatWave) * wave1 + 0.16 * wave2 * swell;
      const prev = this.smooth[i];
      this.smooth[i] = prev + (target - prev) * 0.24;
      out[i] = this.smooth[i];
      peak = Math.max(peak, out[i]);
    }
    this.peak = peak;
    const synced = 0.15 + 0.72 * beatWave + 0.16 * shimmer * swell;
    this.level += (synced - this.level) * 0.32;
    this.melodyLevel += ((0.18 + 0.65 * swell) - this.melodyLevel) * 0.24;
    this.microPulse += ((0.15 + 0.55 * shimmer) - this.microPulse) * 0.3;
    this.beatPulse *= 0.85;
    this.snarePulse *= 0.85;
    this.highPulse *= 0.85;
    this.flux *= 0.85;
    this.bassEnv = Math.max(0, this.bassEnv - 0.03);
    // no music playing: settle into a lively mid-tempo so idle motion stays punchy
    this.energy += (0.55 - this.energy) * 0.04;
    return out;
  }

  /* -------------------------------------------------------------- effects */

  updateEffects(dt, values, now) {
    // sparks off the bar tips on high peaks
    if (this.mode === 'live') {
      for (let i = 0; i < BAR_COUNT; i++) {
        const v = values[i];
        if (v > 0.62 && Math.random() < 0.08 + this.energy * 0.2 + this.highPulse * 0.15) {
          const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
          const rr = this.cdR + this.gap + v * this.barMax;
          this.sparks.push({
            x: this.cx + Math.cos(a) * rr,
            y: this.cy + Math.sin(a) * rr,
            vx: Math.cos(a) * (18 + Math.random() * 26) + (Math.random() - 0.5) * 14,
            vy: Math.sin(a) * (18 + Math.random() * 26) + (Math.random() - 0.5) * 14,
            life: 1,
            hue: (this.colorPhase + i * 5.6) % 360,
          });
        }
      }
      // shockwave ring on heavy bass hits (rarer + slower on mellow tracks)
      if (this.bassEnv > 0.44 && now - this.lastRing > 420 + (1 - this.energy) * 560) {
        this.lastRing = now;
        this.rings.push({ r: this.cdR + 2, a: 0.55, hue: this.colorPhase });
      }
    }

    const ringSpeed = 24 + 34 * this.energy;
    const ringFade = 0.4 + 0.5 * this.energy;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 26 * dt;
      p.life -= dt * (1.0 + 0.8 * this.energy);
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.r += ringSpeed * dt;
      ring.a -= dt * ringFade;
      if (ring.a <= 0) this.rings.splice(i, 1);
    }
    if (this.sparks.length > 260) this.sparks.splice(0, this.sparks.length - 260);
  }

  /* ----------------------------------------------------------------- draw */

  draw(values, now) {
    const { ctx, w, h } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    // continuous base ring anchor so the circle always reads as unified
    ctx.strokeStyle = `hsla(${this.colorPhase.toFixed(1)},100%,65%,0.22)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.cdR + this.gap - 1, 0, TAU);
    ctx.stroke();

    // shockwave rings
    for (const ring of this.rings) {
      ctx.strokeStyle = `hsla(${ring.hue.toFixed(1)},100%,70%,${Math.max(0, ring.a).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(this.cx, this.cy, ring.r, 0, TAU);
      ctx.stroke();
    }

    this.drawBars(values);

    // single-pixel flying sparks
    for (const p of this.sparks) {
      ctx.fillStyle = `hsla(${p.hue.toFixed(1)},100%,${p.life > 0.5 ? 88 : 70}%,${Math.max(0, p.life).toFixed(2)})`;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }

    this.drawCd();
  }

  /** Marketplace "visualiser" selection: drawing style + colour palette. */
  setVisualStyle(style = 'classic', palette = 'rainbow') {
    this.vizStyle = style || 'classic';
    this.vizPalette = palette || 'rainbow';
  }

  hue(i, v) {
    return hueFor(this.vizPalette, i, BAR_COUNT, v, this.colorPhase);
  }

  guideRing(radius) {
    const { ctx, cx, cy } = this;
    ctx.strokeStyle = `hsla(${this.colorPhase.toFixed(1)},80%,60%,0.05)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.stroke();
  }

  drawBars(values) {
    switch (this.vizStyle) {
      case 'spike':
        return this.drawSpikes(values);
      case 'dots':
        return this.drawDots(values);
      case 'wave':
        return this.drawWave(values);
      case 'blocks':
        return this.drawBlocks(values);
      case 'comet':
        return this.drawComet(values);
      case 'petal':
        return this.drawPetal(values);
      case 'split':
        return this.drawSplit(values);
      default:
        return this.drawClassic(values);
    }
  }

  /** The original segmented rainbow ring. */
  drawClassic(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const nSeg = Math.max(3, Math.floor(barMax / STEP));
    const sat = paletteSat(this.vizPalette);

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const segs = Math.max(1, Math.round(v * nSeg));
      const hue = this.hue(i, v);
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      for (let s = 0; s < segs; s++) {
        const rr = cdR + gap + s * STEP;
        const x = Math.round(cx + cos * rr);
        const y = Math.round(cy + sin * rr);
        const isTip = s === segs - 1;
        const bright = isTip ? 88 : 52 + Math.round((s / Math.max(1, segs)) * 16);
        const alpha = isTip ? 1 : 0.5 + (s / Math.max(1, segs)) * 0.45;

        // soft glow halo
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,60%,0.20)`;
        ctx.fillRect(x - 1, y - 1, BLOCK + 1, BLOCK + 1);

        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,${bright}%,${alpha.toFixed(2)})`;
        ctx.fillRect(x, y, BLOCK, BLOCK);

        if (isTip && v > 0.18) {
          ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,96%,1)`;
          ctx.fillRect(x, y, 1, 1);
        }
      }

      // base glow dot hugging the disc
      if (v > 0.02) {
        const bx = Math.round(cx + cos * (cdR + 1));
        const by = Math.round(cy + sin * (cdR + 1));
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,70%,0.35)`;
        ctx.fillRect(bx, by, 1, 1);
      }
    }

    this.guideRing(cdR + gap + nSeg * STEP + 2);
  }

  /** Continuous radial needles — thin, sharp, great for fast tracks. */
  drawSpikes(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const inner = cdR + 1;

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const hue = this.hue(i, v);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const x0 = cx + cos * inner;
      const y0 = cy + sin * inner;
      const x1 = cx + cos * (cdR + gap + v * barMax);
      const y1 = cy + sin * (cdR + gap + v * barMax);

      ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,58%,0.22)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,${62 + Math.round(v * 24)}%,0.95)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      if (v > 0.14) {
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,96%,1)`;
        ctx.fillRect(Math.round(x1), Math.round(y1), 1, 1);
      }
    }

    this.guideRing(cdR + gap + barMax + 2);
  }

  /** Chunky orbiting dots with a trailing ghost — soft & floaty. */
  drawDots(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const hue = this.hue(i, v);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const rr = cdR + gap + v * barMax;
      const x = Math.round(cx + cos * rr);
      const y = Math.round(cy + sin * rr);

      // trailing ghost dot closer to the disc
      const tr = cdR + gap + v * barMax * 0.55;
      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,62%,0.3)`;
      ctx.fillRect(Math.round(cx + cos * tr) - 1, Math.round(cy + sin * tr) - 1, 3, 3);

      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,68%,0.92)`;
      ctx.fillRect(x - 1, y - 1, 3, 3);

      if (v > 0.2) {
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,96%,1)`;
        ctx.fillRect(x, y, 1, 1);
      }
    }

    this.guideRing(cdR + gap + barMax + 3);
  }

  /** One smooth closed ribbon through every bar tip — liquid & melodic. */
  drawWave(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const pts = [];

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const rr = cdR + gap + values[i] * barMax;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }

    // soft fill so the ribbon reads as a body of light
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    const midHue = this.hue(Math.floor(BAR_COUNT / 2), 0.6);
    ctx.fillStyle = `hsla(${midHue.toFixed(1)},${sat}%,58%,0.10)`;
    ctx.fill();

    // per-segment stroke keeps the palette gradient around the ring
    for (let i = 0; i < BAR_COUNT; i++) {
      const j = (i + 1) % BAR_COUNT;
      const hue = this.hue(i, values[i]);
      ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,${64 + Math.round(values[i] * 22)}%,0.95)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.stroke();

      if (values[i] > 0.25) {
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,95%,1)`;
        ctx.fillRect(Math.round(pts[i][0]), Math.round(pts[i][1]), 1, 1);
      }
    }

    this.guideRing(cdR + gap + barMax + 3);
  }

  /** Solid rotated slabs — heavy, blocky, great for bass-driven music. */
  drawBlocks(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const slot = TAU / BAR_COUNT;
    const inner = cdR + gap;

    for (let i = 0; i < BAR_COUNT; i++) {
      const v = values[i];
      const hue = this.hue(i, v);
      const len = Math.max(2, Math.round(v * barMax));
      const w = Math.max(2, Math.round(slot * (cdR + gap) * 0.62));

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-Math.PI / 2 + i * slot);

      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,58%,0.18)`;
      ctx.fillRect(Math.round(inner), -Math.round(w / 2) - 1, len + 1, w + 2);

      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,60%,0.92)`;
      ctx.fillRect(Math.round(inner), -Math.round(w / 2), len, w);

      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,95%,1)`;
      ctx.fillRect(Math.round(inner) + len - 1, -Math.round(w / 2), 1, w);

      ctx.restore();
    }

    this.guideRing(inner + barMax + 2);
  }

  /** Every band is a comet — fading tail, hot head. */
  drawComet(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const inner = cdR + gap;

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const hue = this.hue(i, v);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const steps = Math.max(2, Math.round(v * 26));

      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const rr = inner + v * barMax * t;
        const x = Math.round(cx + cos * rr);
        const y = Math.round(cy + sin * rr);
        const bright = 48 + Math.round(t * 38);
        const alpha = 0.12 + t * t * 0.85;
        const size = t > 0.9 ? 3 : t > 0.55 ? 2 : 1;

        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,${bright}%,${alpha.toFixed(2)})`;
        ctx.fillRect(x - (size >> 1), y - (size >> 1), size, size);
      }

      // hot head
      if (v > 0.1) {
        const hx = Math.round(cx + cos * (inner + v * barMax));
        const hy = Math.round(cy + sin * (inner + v * barMax));
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,96%,1)`;
        ctx.fillRect(hx - 1, hy - 1, 3, 3);
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,72%,0.35)`;
        ctx.fillRect(hx - 2, hy - 2, 5, 5);
      }
    }

    this.guideRing(inner + barMax + 3);
  }

  /** Filled petals opening outward — soft, floral, melodic. */
  drawPetal(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const slot = TAU / BAR_COUNT;
    const inner = cdR + gap * 0.5;

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i + 0.5) * slot;
      const v = values[i];
      const hue = this.hue(i, v);
      const len = Math.max(3, v * barMax);
      const half = slot * 0.42;
      const tipX = cx + Math.cos(a) * (inner + len);
      const tipY = cy + Math.sin(a) * (inner + len);
      const lX = cx + Math.cos(a - half) * inner;
      const lY = cy + Math.sin(a - half) * inner;
      const rX = cx + Math.cos(a + half) * inner;
      const rY = cy + Math.sin(a + half) * inner;

      ctx.beginPath();
      ctx.moveTo(lX, lY);
      ctx.quadraticCurveTo(cx + Math.cos(a - half * 0.4) * (inner + len * 0.55), cy + Math.sin(a - half * 0.4) * (inner + len * 0.55), tipX, tipY);
      ctx.quadraticCurveTo(cx + Math.cos(a + half * 0.4) * (inner + len * 0.55), cy + Math.sin(a + half * 0.4) * (inner + len * 0.55), rX, rY);
      ctx.closePath();
      ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,${58 + Math.round(v * 14)}%,0.82)`;
      ctx.fill();
      ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,${76 + Math.round(v * 16)}%,0.95)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      if (v > 0.3) {
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,95%,1)`;
        ctx.fillRect(Math.round(tipX), Math.round(tipY), 1, 1);
      }
    }

    this.guideRing(inner + barMax + 3);
  }

  /** Each band splits into twin dashes that snap apart on the beat. */
  drawSplit(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const sat = paletteSat(this.vizPalette);
    const inner = cdR + gap;

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const hue = this.hue(i, v);
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const len = Math.max(4, v * barMax);
      const dashA = len * 0.42;
      const dashB = len * 0.3;
      const gapLen = len * 0.14;

      const segs = [
        [inner, inner + dashA],
        [inner + dashA + gapLen, inner + dashA + gapLen + dashB],
      ];

      for (const [r0, r1] of segs) {
        const x0 = Math.round(cx + cos * r0);
        const y0 = Math.round(cy + sin * r0);
        const x1 = Math.round(cx + cos * r1);
        const y1 = Math.round(cy + sin * r1);

        ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,60%,0.22)`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        ctx.strokeStyle = `hsla(${hue.toFixed(1)},${sat}%,${64 + Math.round(v * 22)}%,0.95)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }

      if (v > 0.16) {
        const tx = Math.round(cx + cos * (inner + len));
        const ty = Math.round(cy + sin * (inner + len));
        ctx.fillStyle = `hsla(${hue.toFixed(1)},${sat}%,96%,1)`;
        ctx.fillRect(tx, ty, 1, 1);
      }
    }

    this.guideRing(inner + barMax + 3);
  }

  drawCd() {
    const ctx = this.cdCtx || this.ctx;
    const { cx, cy, sprite, w, h } = this;
    if (this.cdCtx) {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, w, h);
    }
    const d = sprite.width;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.angle);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, -Math.round(d / 2), -Math.round(d / 2));
    ctx.restore();

    // soft glow ring around the disc
    ctx.strokeStyle = 'rgba(120,240,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, this.cdR + 1.5, 0, TAU);
    ctx.stroke();
  }

  /* ----------------------------------------------------------------- loop */

  _loop(now) {
    if (!this._alive) return;
    this._raf = requestAnimationFrame(this._loop);
    const dt = this._last ? Math.min(0.05, (now - this._last) / 1000) : 1 / 60;
    this._last = now;

    this._frames++;
    if (now - this._fpsAt > 500) {
      this.fps = Math.round((this._frames * 1000) / Math.max(1, now - this._fpsAt));
      this._frames = 0;
      this._fpsAt = now;
    }

    // hue drift & CD spin scale with the track's energy: slow songs turn
    // slowly and calmly, high-beat songs whip around
    this.colorPhase = (this.colorPhase + dt * (15 + this.energy * 44)) % 360;
    this.angle += (0.02 + this.energy * 0.05) * (dt * 60);
    if (this.angle > TAU) this.angle -= TAU;

    const values = this.mode === 'live' ? this.readLive(now, dt) : this.readAmbient(now);
    this.updateEffects(dt, values, now);
    this.draw(values, now);
  }
}

export function createVisualizer(canvas) {
  return new PixelVisualizer(canvas);
}
