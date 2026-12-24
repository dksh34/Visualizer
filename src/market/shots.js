/**
 * Shop "shots" — 3 deterministic carousel images per marketplace item.
 * Painted with canvas 2D (or inline SVG for visualizers) so the shop can
 * show real-looking previews without spinning up WebGL contexts.
 *
 * Shot 0 = calm · shot 1 = mid · shot 2 = full energy.
 */
import { cdArtCanvas } from '../engine/cdArt';
import { hueFor, paletteSat } from '../engine/palettes';

const W = 480;
const H = 270;
const TAU = Math.PI * 2;
const cache = new Map();

/* --------------------------------------------------------------- helpers */

const hashStr = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const rngFrom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const lerpHex = (a, b, t) => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
};

function canvasShot(draw) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  draw(ctx, W, H);
  return cv.toDataURL('image/png');
}

function darkBg(ctx, top = '#0a0c14', bottom = '#05060a') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/* ------------------------------------------------------------------- cd */

function cdShot(item, v) {
  return canvasShot((ctx) => {
    darkBg(ctx, '#0c0e16', '#05060a');
    const cx = W / 2;
    const cy = H / 2;
    const size = 136;
    const disc = cdArtCanvas(item.scheme || null, size);
    const angle = [-0.42, 0.08, 0.4][v];

    // floor glow
    const glow = ctx.createRadialGradient(cx, cy + 40, 10, cx, cy + 40, 130);
    glow.addColorStop(0, 'rgba(56,242,255,0.14)');
    glow.addColorStop(1, 'rgba(56,242,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = false;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.drawImage(disc, -size / 2, -size / 2);
    ctx.restore();

    // light sweep
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const sweep = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
    const p = 0.2 + v * 0.3;
    sweep.addColorStop(Math.max(0, p - 0.28), 'rgba(255,255,255,0)');
    sweep.addColorStop(Math.min(1, p), 'rgba(255,255,255,0.28)');
    sweep.addColorStop(Math.min(1, p + 0.28), 'rgba(255,255,255,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(0, 0, size / 2 - 1, 0, TAU);
    ctx.clip();
    ctx.fillStyle = sweep;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  });
}

/* ----------------------------------------------------------------- blob */

function blobShot(item, v) {
  return canvasShot((ctx) => {
    darkBg(ctx, '#0a0b12', '#05060a');
    const cx = W / 2;
    const cy = H / 2 + 4;
    const r = 54 + v * 5;
    const variant = item.blobStyle || 'orb';

    const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.1);
    halo.addColorStop(0, `${item.color}55`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    if (variant === 'jelly') {
      ctx.beginPath();
      for (let a = 0; a <= TAU + 0.01; a += 0.05) {
        const rr = r * (1 + 0.07 * Math.sin(4 * a + v * 1.7) + 0.045 * Math.sin(7 * a + v));
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.96;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
    }

    const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.36, r * 0.08, cx, cy, r);
    g.addColorStop(0, item.highlight);
    g.addColorStop(0.45, lerpHex(item.color, item.highlight, 0.35));
    g.addColorStop(1, lerpHex(item.color, '#04060c', 0.55));
    ctx.fillStyle = g;
    ctx.fill();

    if (variant === 'plasma') {
      ctx.globalCompositeOperation = 'lighter';
      const rand = rngFrom(hashStr(item.id) + v);
      for (let i = 0; i < 5; i++) {
        const a = rand() * TAU;
        const d = rand() * r * 0.7;
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d;
        const pr = 8 + rand() * 16;
        const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
        pg.addColorStop(0, `${item.highlight}88`);
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, TAU);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    if (variant === 'ring') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = `${item.highlight}cc`;
      ctx.lineWidth = 2;
      ctx.shadowColor = item.highlight;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      ctx.strokeStyle = `${item.highlight}99`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  });
}

/* ----------------------------------------------------------------- viz */

function vizSvg(item, v) {
  const cx = W / 2;
  const cy = H / 2;
  const r0 = 26;
  const maxLen = 44;
  const n = 44;
  const intensity = [0.45, 0.75, 1][v];
  const phase = [0, 60, 150][v];
  const sat = paletteSat(item.palette);

  const bars = [];
  for (let i = 0; i < n; i++) {
    const raw = 0.3 + 0.7 * Math.abs(Math.sin(i * 0.9 + phase * 0.02) * 0.62 + Math.sin(i * 0.31 + 1.2) * 0.38);
    const val = Math.min(1, raw * intensity);
    const a = -Math.PI / 2 + (i / n) * TAU;
    const hue = hueFor(item.palette, i, n, val, phase);
    bars.push({ i, val, a, hue, cos: Math.cos(a), sin: Math.sin(a) });
  }

  const color = (b) => `hsl(${b.hue.toFixed(1)},${sat}%,62%)`;
  let shape = '';

  if (item.style === 'spike') {
    shape = bars
      .map(
        (b) =>
          `<line x1="${(cx + b.cos * r0).toFixed(1)}" y1="${(cy + b.sin * r0).toFixed(1)}" x2="${(cx + b.cos * (r0 + b.val * maxLen)).toFixed(
            1
          )}" y2="${(cy + b.sin * (r0 + b.val * maxLen)).toFixed(1)}" stroke="${color(b)}" stroke-width="1.4"/>`
      )
      .join('');
  } else if (item.style === 'dots') {
    shape = bars
      .map((b) => {
        const rr = r0 + b.val * maxLen;
        const tr = r0 + b.val * maxLen * 0.55;
        return `<circle cx="${(cx + b.cos * tr).toFixed(1)}" cy="${(cy + b.sin * tr).toFixed(1)}" r="1.6" fill="${color(b)}" opacity="0.45"/>` +
          `<circle cx="${(cx + b.cos * rr).toFixed(1)}" cy="${(cy + b.sin * rr).toFixed(1)}" r="2.6" fill="${color(b)}"/>`;
      })
      .join('');
  } else if (item.style === 'wave') {
    const pts = bars.map((b) => `${(cx + b.cos * (r0 + b.val * maxLen)).toFixed(1)},${(cy + b.sin * (r0 + b.val * maxLen)).toFixed(1)}`).join(' ');
    const mid = `hsl(${hueFor(item.palette, n >> 1, n, 0.6, phase).toFixed(1)},${sat}%,64%)`;
    shape = `<polygon points="${pts}" fill="${mid}" fill-opacity="0.14" stroke="${mid}" stroke-width="1.3"/>`;
  } else if (item.style === 'blocks') {
    shape = bars
      .map((b) => {
        const len = Math.max(3, b.val * maxLen);
        const deg = ((b.a * 180) / Math.PI).toFixed(1);
        return `<g transform="translate(${cx} ${cy}) rotate(${deg})"><rect x="${r0}" y="-3" width="${len.toFixed(1)}" height="6" fill="${color(b)}"/></g>`;
      })
      .join('');
  } else if (item.style === 'comet') {
    shape = bars
      .map((b) => {
        let out = '';
        const steps = Math.max(2, Math.round(b.val * 10));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const rr = r0 + b.val * maxLen * t;
          const size = t > 0.85 ? 3 : t > 0.5 ? 2 : 1;
          out += `<rect x="${(cx + b.cos * rr - size / 2).toFixed(1)}" y="${(cy + b.sin * rr - size / 2).toFixed(1)}" width="${size}" height="${size}" fill="${color(
            b
          )}" opacity="${(0.15 + t * 0.85).toFixed(2)}"/>`;
        }
        return out;
      })
      .join('');
  } else if (item.style === 'petal') {
    shape = bars
      .map((b) => {
        const half = (TAU / n) * 0.42;
        const len = Math.max(4, b.val * maxLen);
        const p = (ang, rr) => `${(cx + Math.cos(ang) * rr).toFixed(1)},${(cy + Math.sin(ang) * rr).toFixed(1)}`;
        return `<polygon points="${p(b.a - half, r0)} ${p(b.a, r0 + len)} ${p(b.a + half, r0)}" fill="${color(b)}" fill-opacity="0.82" stroke="${color(
          b
        )}" stroke-width="0.8"/>`;
      })
      .join('');
  } else if (item.style === 'split') {
    shape = bars
      .map((b) => {
        const len = Math.max(5, b.val * maxLen);
        const d1 = len * 0.42;
        const d2 = len * 0.3;
        const gap = len * 0.14;
        const seg = (r0a, r0b) =>
          `<line x1="${(cx + b.cos * r0a).toFixed(1)}" y1="${(cy + b.sin * r0a).toFixed(1)}" x2="${(cx + b.cos * r0b).toFixed(
            1
          )}" y2="${(cy + b.sin * r0b).toFixed(1)}" stroke="${color(b)}" stroke-width="2.4" stroke-linecap="round"/>`;
        return seg(r0, r0 + d1) + seg(r0 + d1 + gap, r0 + d1 + gap + d2);
      })
      .join('');
  } else {
    // classic — segmented squares
    shape = bars
      .map((b) => {
        let out = '';
        const steps = Math.max(1, Math.round(b.val * 7));
        for (let s = 0; s < steps; s++) {
          const rr = r0 + s * 7;
          out += `<rect x="${(cx + b.cos * rr - 2).toFixed(1)}" y="${(cy + b.sin * rr - 2).toFixed(1)}" width="4" height="4" fill="${color(b)}"/>`;
        }
        return out;
      })
      .join('');
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="#06080e"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r0 - 4}" fill="rgba(4,6,12,0.9)" stroke="rgba(255,255,255,0.22)"/>` +
    shape +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* ------------------------------------------------------------ bg themes */

function themeShot(item, v) {
  return canvasShot((ctx) => {
    const t = item.theme;
    darkBg(ctx, '#060a14', '#03050a');

    // subtle top light cone (matches ParticleRays on the home stage)
    const cone = ctx.createRadialGradient(W * 0.5, -20, 10, W * 0.5, H * 0.4, W * 0.55);
    cone.addColorStop(0, `${t.ray}38`);
    cone.addColorStop(0.55, `${t.ray}10`);
    cone.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, W, H);

    // perspective cyan topography contour lines (matches Topography during playback)
    const rows = 16;
    const amp = 14 + v * 12;
    const phase = v * 1.15;
    for (let r = 0; r < rows; r++) {
      const depth = r / (rows - 1);
      const baseY = H * 0.16 + depth * H * 0.78;
      const alpha = 0.18 + depth * 0.72;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 6) {
        const nx = (x / W) * 2 - 1;
        const ridge =
          Math.sin(nx * 3.4 + r * 0.45 + phase) * 0.55 +
          Math.cos(nx * 6.2 - r * 0.32 - phase * 0.7) * 0.3 +
          Math.sin(nx * 1.8 + r * 0.2) * 0.35;
        const env = Math.exp(-nx * nx * 0.85);
        const y = baseY - ridge * amp * (0.35 + depth * 0.85) * (0.45 + 0.55 * env);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = t.topo;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 0.9 + depth * 1.1;
      ctx.shadowColor = t.topo;
      ctx.shadowBlur = depth > 0.55 ? 8 : 3;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // fine sparkling particles
    const rand = rngFrom(hashStr(item.id) + v);
    ctx.fillStyle = t.particle;
    for (let i = 0; i < 42; i++) {
      const x = rand() * W;
      const y = rand() * H;
      const s = rand() > 0.82 ? 2 : 1;
      ctx.globalAlpha = 0.2 + rand() * 0.55;
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  });
}

/* --------------------------------------------------- bg components (2D) */

const DOT_COLORS = ['#38f2ff', '#ff3df2', '#ffffff', '#c6ff5e'];

const PAINTERS = {
  DotField(ctx, v, item) {
    darkBg(ctx);
    const b = item.base;
    const lens = [
      [0.3, 0.35],
      [0.62, 0.5],
      [0.5, 0.62],
    ][v];
    const lx = lens[0] * W;
    const ly = lens[1] * H;
    const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 78);
    glow.addColorStop(0, `rgba(255,255,255,${0.1 + v * 0.07})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const step = 13;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const dx = x - lx;
        const dy = y - ly;
        const d = Math.hypot(dx, dy);
        const pull = Math.exp(-(d * d) / (58 * 58));
        const px = x + (dx / Math.max(d, 1)) * pull * (10 + v * 12);
        const py = y + (dy / Math.max(d, 1)) * pull * (10 + v * 12);
        const mixT = Math.min(1, Math.max(0, px / W));
        ctx.fillStyle = lerpHex(b.gradientFrom, b.gradientTo, mixT);
        ctx.globalAlpha = 0.35 + pull * 0.6;
        ctx.beginPath();
        ctx.arc(px, py, 1.5 + pull * 1.6, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  DotGrid(ctx, v, item) {
    darkBg(ctx);
    const b = item.base;
    const c = [
      [0.5, 0.5],
      [0.36, 0.55],
      [0.64, 0.45],
    ][v];
    const cx = c[0] * W;
    const cy = c[1] * H;
    const ring = 34 + v * 46;
    const step = 15;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const d = Math.hypot(x - cx, y - cy);
        const wave = Math.exp(-((d - ring) ** 2) / (26 * 26));
        const r = 1.5 + wave * (2.4 + v * 1.6);
        ctx.fillStyle = wave > 0.4 ? b.activeColor : b.baseColor;
        ctx.globalAlpha = 0.55 + wave * 0.45;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  },

  Ballpit(ctx, v, item) {
    darkBg(ctx);
    const rand = rngFrom(hashStr(item.id) + v);
    const light = ctx.createRadialGradient(W / 2, -30, 10, W / 2, -30, 240);
    light.addColorStop(0, `rgba(255,255,255,${0.1 + v * 0.08})`);
    light.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);

    const count = 30 + v * 16;
    for (let i = 0; i < count; i++) {
      const r = 7 + rand() * 11;
      const x = rand() * W;
      const y = H - Math.pow(rand(), 1.6) * (H - 20);
      const col = item.base.colors[i % item.base.colors.length];
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.25, col);
      g.addColorStop(1, lerpHex(col, '#04060c', 0.6));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  },

  MagicRings(ctx, v, item) {
    darkBg(ctx);
    const b = item.base;
    const cx = W / 2;
    const cy = H / 2;
    const rings = 4 + v;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((-8 + v * 8) * (Math.PI / 180));
    for (let k = 0; k < rings; k++) {
      const rr = 24 + k * (15 + v * 4);
      const col = lerpHex(b.color, b.colorTwo, k / Math.max(1, rings - 1));
      ctx.strokeStyle = col;
      ctx.lineWidth = k === v ? 2.6 : 1.5;
      ctx.globalAlpha = 0.5 + (k / rings) * 0.5;
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr, rr * 0.62, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  },

  MicroSlats(ctx, v, item) {
    darkBg(ctx, '#05070d', '#030408');
    const b = item.base;
    const sw = 10;
    const gp = 3;
    const rh = 22;
    const rg = 5;
    for (let x = 4; x < W; x += sw + gp) {
      const col = Math.floor(x / (sw + gp));
      const yOff = Math.sin(col * 0.55 + v * 1.7) * (7 + v * 7);
      for (let y = -10; y < H + 10; y += rh + rg) {
        const yy = y + yOff;
        const wave = 0.5 + 0.5 * Math.sin(col * 0.4 + y * 0.05 + v * 2.2);
        ctx.fillStyle = lerpHex('#0a1420', b.color, 0.25 + wave * 0.6);
        ctx.globalAlpha = 0.75 + wave * 0.25;
        ctx.beginPath();
        ctx.roundRect(x, yy, sw, rh, 3);
        ctx.fill();
        if (wave > 0.72) {
          ctx.fillStyle = `${b.glintColor}cc`;
          ctx.fillRect(x + 1, yy + 2, sw - 2, 2);
        }
      }
    }
    ctx.globalAlpha = 1;
  },

  NeonGlyphs(ctx, v, item) {
    darkBg(ctx, '#05070c', '#030406');
    const b = item.base;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&*+=<>?!';
    const rand = rngFrom(hashStr(item.id) + v);
    const cell = 16;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = cell / 2; y < H; y += cell) {
      for (let x = cell / 2; x < W; x += cell) {
        const lit = rand() < 0.34 + v * 0.2;
        if (!lit) continue;
        const ch = chars[Math.floor(rand() * chars.length)];
        const col = b.colors[Math.floor(rand() * b.colors.length)];
        // depth ghost
        ctx.fillStyle = `${col}33`;
        ctx.fillText(ch, x + 3, y + 3);
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 7;
        ctx.fillText(ch, x, y);
        ctx.shadowBlur = 0;
      }
    }
    if (v === 2) {
      // one scrambled row, mid-beat
      const y = 30 + Math.floor(rand() * (H - 60));
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 9;
      for (let x = cell / 2; x < W; x += cell) {
        if (rand() < 0.6) ctx.fillText(chars[Math.floor(rand() * chars.length)], x, y);
      }
      ctx.shadowBlur = 0;
    }
  },

  AcidSquares(ctx, v, item) {
    darkBg(ctx, '#0d0b13', '#060509');
    const b = item.base;
    const size = 52;
    const gap = 10;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 6; gx++) {
        const x = 16 + gx * (size + gap);
        const y = 8 + gy * (size + gap);
        ctx.save();
        ctx.translate(x + size / 2, y + size / 2);
        ctx.rotate((35 * Math.PI) / 180);
        const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
        g.addColorStop(0, b.accentColor);
        g.addColorStop(1, b.secondaryColor);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.8;
        const s = size * 0.72;
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s, 6);
        ctx.fill();
        // gloss
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.roundRect(-s / 2, -s / 2, s, s * 0.3, 6);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
    // acid pulse ripple
    const origins = [
      [0.3, 0.4],
      [0.68, 0.55],
      [0.5, 0.3],
    ];
    const [ox, oy] = origins[v];
    ctx.strokeStyle = `${b.accentColor}aa`;
    ctx.lineWidth = 3;
    ctx.shadowColor = b.accentColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(ox * W, oy * H, 26 + v * 34, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
  },

  LiquidChrome(ctx, v, item) {
    darkBg(ctx, '#0b0d12', '#05060a');
    const b = item.base;
    const phase = v * 1.9;
    for (let y = 0; y < H; y += 4) {
      const off = Math.sin(y * 0.055 + phase) * (26 + v * 30);
      const g = ctx.createLinearGradient(off - 60, 0, off + W + 60, 0);
      g.addColorStop(0, '#0c0f14');
      g.addColorStop(0.22, lerpHex(b.color, '#0c0f14', 0.35));
      g.addColorStop(0.42, '#f2f7fc');
      g.addColorStop(0.5, lerpHex(b.color, '#ffffff', 0.5));
      g.addColorStop(0.62, '#9db4c8');
      g.addColorStop(0.82, lerpHex(b.color, '#0c0f14', 0.55));
      g.addColorStop(1, '#0c0f14');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, W, 4);
    }
  },

  Ferrofluid(ctx, v, item) {
    darkBg(ctx, '#07090f', '#04050a');
    const b = item.base;
    const cx = W / 2;
    const cy = H * 0.62;
    const baseR = 46 + v * 6;
    const spikes = 10 + v * 8;

    ctx.beginPath();
    for (let a = 0; a <= TAU + 0.02; a += 0.04) {
      const spike = Math.pow(Math.abs(Math.sin(a * (spikes / 2))), 3) * (20 + v * 34);
      const rr = baseR + spike + Math.sin(a * 3 + v) * 6;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr * 0.9;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - 14, cy - 18, 6, cx, cy, baseR + 40);
    g.addColorStop(0, '#101a2c');
    g.addColorStop(0.6, '#05070d');
    g.addColorStop(1, '#020306');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = `${b.colors[1]}aa`;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = b.colors[1];
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(cx + 20, cy - 10, 4, cx + 20, cy - 10, 50);
    glow.addColorStop(0, `${b.colors[2]}44`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx + 20, cy - 10, 50, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  },

  Lightfall(ctx, v, item) {
    darkBg(ctx, '#04060c', '#020306');
    const b = item.base;
    const topGlow = ctx.createRadialGradient(W / 2, -40, 10, W / 2, -40, 260);
    topGlow.addColorStop(0, `${b.colors[0]}3a`);
    topGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);

    const rand = rngFrom(hashStr(item.id) + v);
    const count = 5 + v * 6;
    for (let i = 0; i < count; i++) {
      const x = rand() * W;
      const len = (40 + rand() * 75) * (0.6 + v * 0.5);
      const y0 = -8 + rand() * 36;
      const col = b.colors[i % b.colors.length];
      const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.7, `${col}bb`);
      g.addColorStop(1, '#ffffff');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y0 + len);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = col;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(x, y0 + len, 2.2, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  },
};

/* ----------------------------------------------------------------- api */

function buildShots(item) {
  if (item.type === 'cd') return [0, 1, 2].map((v) => cdShot(item, v));
  if (item.type === 'blob') return [0, 1, 2].map((v) => blobShot(item, v));
  if (item.type === 'viz') return [0, 1, 2].map((v) => vizSvg(item, v));
  if (item.component) {
    const painter = PAINTERS[item.component];
    if (painter) return [0, 1, 2].map((v) => canvasShot((ctx) => painter(ctx, v, item)));
    return [0, 1, 2].map((v) => themeShot(item, v));
  }
  return [0, 1, 2].map((v) => themeShot(item, v));
}

/** @returns {string[]} 3 data-URLs for the item's carousel */
export function itemShots(item) {
  if (!item) return [];
  if (cache.has(item.id)) return cache.get(item.id);
  let shots;
  try {
    shots = buildShots(item);
  } catch {
    shots = [0, 1, 2].map(() => '');
  }
  cache.set(item.id, shots);
  return shots;
}

export default itemShots;
