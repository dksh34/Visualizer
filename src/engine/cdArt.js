/**
 * Procedural pixel CD art with configurable colour schemes —
 * the marketplace "CD ART" items are just schemes fed through this.
 */

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const put = (data, i, r, g, b, a = 255) => {
  data[i] = r;
  data[i + 1] = g;
  data[i + 2] = b;
  data[i + 3] = a;
};

const RGB = (hex) => {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const DEFAULT_SCHEME = {
  rim: '#08080c',
  hub: '#f6f6fa',
  clear: '#7a7c86',
  data: '#c8c8d2',
  prism: ['#2cecff', '#a8ff3e', '#ffe840'],
};

/**
 * @param {number} size edge length in px
 * @param {object} scheme { rim, hub, clear, data, prism:[3 hex colors],
 *                          pattern?: 'stripe' | 'rings' | 'check' | 'vortex' }
 * @returns {{data: Uint8ClampedArray, size: number}}
 */
export function generateCdArt(size = 128, scheme = DEFAULT_SCHEME) {
  const s = { ...DEFAULT_SCHEME, ...(scheme || {}) };
  const rim = RGB(s.rim);
  const hub = RGB(s.hub);
  const clear = RGB(s.clear);
  const data = RGB(s.data);
  const prism = (s.prism || DEFAULT_SCHEME.prism).map(RGB);

  const out = new Uint8ClampedArray(size * size * 4);
  const c = (size - 1) / 2;
  const R = size / 2 - 1;
  const rimInner = R - Math.max(2, Math.round(size * 0.03));
  const hubOuter = Math.max(7, Math.round(size * 0.115));
  const hole = Math.max(3, Math.round(size * 0.058));
  const clearBand = hubOuter + Math.max(2, Math.round(size * 0.02));
  const bandW = Math.max(6, size * 0.072);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.sqrt(dx * dx + dy * dy);
      const i = (y * size + x) * 4;
      if (d > R) continue;

      if (d > rimInner) {
        const shade = d > R - 1.2 ? 4 : 10;
        put(out, i, shade + rim[0] * 0.08, shade + rim[1] * 0.08, shade + rim[2] * 0.08);
        continue;
      }

      if (d < hole) continue;

      if (d < hubOuter) {
        const t = (d - hole) / Math.max(1, hubOuter - hole);
        const k = t > 0.86 ? 0.66 : 1 - t * 0.1;
        put(out, i, Math.round(hub[0] * k), Math.round(hub[1] * k), Math.round(hub[2] * k));
        continue;
      }

      if (d < clearBand) {
        const m = BAYER[y % 4][x % 4];
        const k = 0.72 + (m % 3) * 0.1;
        put(out, i, Math.round(clear[0] * k), Math.round(clear[1] * k), Math.round(clear[2] * k));
        continue;
      }

      const ang = Math.atan2(dy, dx);
      const m = BAYER[y % 4][x % 4] / 16;
      const radial = Math.sin(d * 0.19 + ang * 2.0);
      const sweep = Math.sin(ang * 4.0 - d * 0.05);
      let base = 158 + radial * 44 + sweep * 20;
      base = clamp(base + (m - 0.5) * 54, 74, 236) / 255;

      let r = data[0] * base;
      let g = data[1] * base;
      let b = data[2] * base;

      const diag = (x * 2 + y * 3) / bandW;
      let slot;
      switch (s.pattern) {
        case 'rings':
          slot = Math.floor((d - clearBand) / bandW);
          break;
        case 'check':
          slot = Math.floor(x / bandW) + Math.floor(y / (bandW * 1.35));
          break;
        case 'vortex':
          slot = Math.floor((ang + Math.PI) / (Math.PI / 7)) + Math.floor(d / (bandW * 2.2));
          break;
        default:
          slot = Math.floor(diag);
      }
      const stripe = ((slot % 6) + 6) % 6;
      if (stripe === 2 && m > 0.3) [r, g, b] = prism[0];
      else if (stripe === 3 && m > 0.48) [r, g, b] = prism[1];
      else if (stripe === 4 && m > 0.62) [r, g, b] = prism[2];

      put(out, i, Math.round(r), Math.round(g), Math.round(b));
    }
  }

  return { data: out, size };
}

/** Renders a scheme to an offscreen canvas usable as a visualizer CD source. */
export function cdArtCanvas(scheme, size = 128) {
  const { data, size: s } = generateCdArt(size, scheme);
  const cv = document.createElement('canvas');
  cv.width = s;
  cv.height = s;
  cv.getContext('2d').putImageData(new ImageData(data, s, s), 0, 0);
  return cv;
}

/** Cached data-URL preview (used by the marketplace grid). */
const previewCache = new Map();
export function cdArtDataUrl(scheme, size = 96) {
  const key = `${size}:${JSON.stringify(scheme || 'default')}`;
  if (previewCache.has(key)) return previewCache.get(key);
  const url = cdArtCanvas(scheme, size).toDataURL('image/png');
  previewCache.set(key, url);
  return url;
}

export default generateCdArt;
