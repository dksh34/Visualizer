import { generateCdPixels } from './cdPixels.js';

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
    this.mode = 'ambient';
    this.colorPhase = 0;
    this.angle = 0;
    this.smooth = new Float32Array(BAR_COUNT);
    this.values = new Float32Array(BAR_COUNT);
    this.bandAvg = new Float32Array(BAR_COUNT / 2);
    this.bandAvg.fill(0.22);
    this.sparks = [];
    this.rings = [];
    this.subAvg = 0.25;
    this.midAvg = 0.2;
    this.highAvg = 0.15;
    this.bassEnv = 0;
    this.beatPulse = 0;
    this.snarePulse = 0;
    this.highPulse = 0;
    this.flux = 0;
    this.beatCount = 0;
    this.lastBeatAt = -1000;
    this.level = 0;
    this.lastRing = -1000;
    this.cdSource = null;
    this.cdNative = null;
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
  }

  setAnalyser(analyser) {
    this.analyser = analyser || null;
    this.freq = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  }

  setMode(mode) {
    this.mode = mode === 'live' ? 'live' : 'ambient';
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
      flux: this.flux,
      beatCount: this.beatCount,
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
    const n = this.freq.length;
    const half = BAR_COUNT / 2;
    const sr = this.analyser.context?.sampleRate || 44100;
    const binHz = sr / (this.analyser.fftSize || 2048);

    // Helper: average normalized [0..1] energy between loHz and hiHz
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
      return mean * 0.65 + peakBin * 0.35;
    };

    // 3 calibrated trap/music bands: Sub/Kick (35-130Hz), Mid/Snare (220-2200Hz), High/Hats (4200-14000Hz)
    const sub = bandEnergy(35, 130);
    const mid = bandEnergy(220, 2200);
    const high = bandEnergy(4200, 14000);

    // Adaptive running baselines (~220ms memory) so loud mastered tracks never pin at 1.0
    const avgAlpha = 1 - Math.exp(-dt / 0.22);
    this.subAvg += (sub - this.subAvg) * avgAlpha;
    this.midAvg += (mid - this.midAvg) * avgAlpha;
    this.highAvg += (high - this.highAvg) * avgAlpha;

    // Positive spectral flux (beat onsets)
    const subFlux = Math.max(0, sub - this.subAvg * 1.03);
    const midFlux = Math.max(0, mid - this.midAvg * 1.05);
    const highFlux = Math.max(0, high - this.highAvg * 1.06);

    const kick = Math.min(1, subFlux * 5.2);
    const snare = Math.min(1, midFlux * 4.6);
    const hat = Math.min(1, highFlux * 4.2);

    // Snappy beat-bounce envelopes: instant attack, crisp ~85ms decay
    if (kick > this.beatPulse) this.beatPulse = kick;
    else this.beatPulse *= Math.exp(-dt * 11.5);

    if (snare > this.snarePulse) this.snarePulse = snare;
    else this.snarePulse *= Math.exp(-dt * 13.0);

    if (hat > this.highPulse) this.highPulse = hat;
    else this.highPulse *= Math.exp(-dt * 15.0);

    if (kick > 0.32 && now - this.lastBeatAt > 175) {
      this.lastBeatAt = now;
      this.beatCount += 1;
    }

    // Logarithmic 32-band mirrored equalizer (35Hz -> 14kHz) with per-band adaptive flux
    const minFreq = 35;
    const maxFreq = Math.min(14000, sr * 0.45);
    const ratio = maxFreq / minFreq;
    let peak = 0;
    let fluxSum = 0;
    const floorBase = 0.11;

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

      // Per-band adaptive baseline so every frequency band dances instead of pinning
      this.bandAvg[k] += (m - this.bandAvg[k]) * avgAlpha;
      const bFlux = Math.max(0, m - this.bandAvg[k] * 0.96);
      fluxSum += bFlux;

      const rel = Math.max(0, Math.min(1, (m - this.bandAvg[k] * 0.45) / Math.max(0.18, 1 - this.bandAvg[k] * 0.45)));
      const bandBeatBoost = k < 10 ? this.beatPulse * 0.38 : k < 22 ? this.snarePulse * 0.3 : this.highPulse * 0.28;
      const dance = Math.min(1, rel * 0.48 + bFlux * 3.8 + bandBeatBoost);

      const indices = [k, BAR_COUNT - 1 - k];
      for (const i of indices) {
        const target = Math.max(floorBase, Math.min(1, floorBase + dance * (1 - floorBase)));
        const prev = this.smooth[i];
        const next = target > prev ? prev + (target - prev) * 0.84 : prev + (target - prev) * 0.28;
        this.smooth[i] = next;
        out[i] = next;
        peak = Math.max(peak, next);
      }
    }

    this.flux = Math.min(1, (fluxSum / half) * 5.0);
    const overall = sub * 0.45 + mid * 0.35 + high * 0.2;
    this.level += (overall - this.level) * 0.35;
    this.peak = peak;
    this.bassEnv = Math.max(this.beatPulse, this.bassEnv * Math.exp(-dt * 9.0));
    return out;
  }

  readAmbient(now) {
    const out = this.values;
    const t = now * 0.001;
    let peak = 0;
    for (let i = 0; i < BAR_COUNT; i++) {
      const n =
        Math.sin(t * 0.7 + i * 0.35) * 0.5 +
        Math.sin(t * 1.31 + i * 0.11) * 0.32 +
        Math.sin(t * 0.43 - i * 0.53) * 0.3;
      const target = 0.13 + 0.08 * (0.5 + 0.5 * n) + Math.random() * 0.015;
      const prev = this.smooth[i];
      this.smooth[i] = prev + (target - prev) * 0.12;
      out[i] = this.smooth[i];
      peak = Math.max(peak, out[i]);
    }
    this.peak = peak;
    this.level += (0.06 - this.level) * 0.08;
    this.beatPulse *= 0.85;
    this.snarePulse *= 0.85;
    this.highPulse *= 0.85;
    this.flux *= 0.85;
    this.bassEnv = Math.max(0, this.bassEnv - 0.03);
    return out;
  }

  /* -------------------------------------------------------------- effects */

  updateEffects(dt, values, now) {
    // sparks off the bar tips on high peaks
    if (this.mode === 'live') {
      for (let i = 0; i < BAR_COUNT; i++) {
        const v = values[i];
        if (v > 0.74 && Math.random() < 0.16) {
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
      // shockwave ring on heavy bass hits
      if (this.bassEnv > 0.42 && now - this.lastRing > 420) {
        this.lastRing = now;
        this.rings.push({ r: this.cdR + 2, a: 0.55, hue: this.colorPhase });
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 26 * dt;
      p.life -= dt * 1.6;
      if (p.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.r += 46 * dt;
      ring.a -= dt * 0.75;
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

  drawBars(values) {
    const { ctx, cx, cy, cdR, gap, barMax } = this;
    const nSeg = Math.max(3, Math.floor(barMax / STEP));

    for (let i = 0; i < BAR_COUNT; i++) {
      const a = -Math.PI / 2 + (i / BAR_COUNT) * TAU;
      const v = values[i];
      const segs = Math.max(1, Math.round(v * nSeg));
      const hue = (this.colorPhase + i * (360 / BAR_COUNT) * 1.7) % 360;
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
        ctx.fillStyle = `hsla(${hue.toFixed(1)},100%,60%,0.20)`;
        ctx.fillRect(x - 1, y - 1, BLOCK + 1, BLOCK + 1);

        ctx.fillStyle = `hsla(${hue.toFixed(1)},100%,${bright}%,${alpha.toFixed(2)})`;
        ctx.fillRect(x, y, BLOCK, BLOCK);

        if (isTip && v > 0.18) {
          ctx.fillStyle = `hsla(${hue.toFixed(1)},100%,96%,1)`;
          ctx.fillRect(x, y, 1, 1);
        }
      }

      // base glow dot hugging the disc
      if (v > 0.02) {
        const bx = Math.round(cx + cos * (cdR + 1));
        const by = Math.round(cy + sin * (cdR + 1));
        ctx.fillStyle = `hsla(${hue.toFixed(1)},100%,70%,0.35)`;
        ctx.fillRect(bx, by, 1, 1);
      }
    }

    // faint outer guide ring
    ctx.strokeStyle = `hsla(${this.colorPhase.toFixed(1)},80%,60%,0.05)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, cdR + gap + nSeg * STEP + 2, 0, TAU);
    ctx.stroke();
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

    // hue cycles continuously, CD spins at a constant 0.045 rad / frame @60fps
    this.colorPhase = (this.colorPhase + dt * 44) % 360;
    this.angle += 0.045 * (dt * 60);
    if (this.angle > TAU) this.angle -= TAU;

    const values = this.mode === 'live' ? this.readLive(now, dt) : this.readAmbient(now);
    this.updateEffects(dt, values, now);
    this.draw(values, now);
  }
}

export function createVisualizer(canvas) {
  return new PixelVisualizer(canvas);
}
