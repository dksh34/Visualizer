// Procedural Collaborapix-style pixel-art CD sprite.
// Pure JS (no DOM) so it can run in the browser fallback AND in scripts/gen-cd.mjs.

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

/**
 * Generates an RGBA buffer of a crisp 16-bit style CD.
 * - stepped black outer edge (pixel circle steps)
 * - dithered silver data area
 * - white inner spindle hub + transparent spindle hole
 * - diagonal cyan / lime / yellow prism reflections
 */
export function generateCdPixels(size = 128) {
  const data = new Uint8ClampedArray(size * size * 4);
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

      // stepped black outer rim
      if (d > rimInner) {
        const shade = d > R - 1.2 ? 4 : 10;
        put(data, i, shade, shade, shade + 4);
        continue;
      }

      // spindle hole
      if (d < hole) continue;

      // white inner spindle hub
      if (d < hubOuter) {
        const t = (d - hole) / Math.max(1, hubOuter - hole);
        const v = t > 0.86 ? 168 : 248 - Math.round(t * 26);
        put(data, i, v, v, v + 2);
        continue;
      }

      // clear inner band just outside the hub
      if (d < clearBand) {
        const m = BAYER[y % 4][x % 4];
        const v = 120 + (m % 3) * 14;
        put(data, i, v, v + 2, v + 8);
        continue;
      }

      const ang = Math.atan2(dy, dx);
      const m = BAYER[y % 4][x % 4] / 16;
      const radial = Math.sin(d * 0.19 + ang * 2.0);
      const sweep = Math.sin(ang * 4.0 - d * 0.05);
      let base = 158 + radial * 44 + sweep * 20;
      base = clamp(base + (m - 0.5) * 54, 74, 236);

      let r = base;
      let g = base;
      let b = base + 6;

      // diagonal prism reflections (dithered so they stay pixel-crisp)
      const diag = (x * 2 + y * 3) / bandW;
      const stripe = ((Math.floor(diag) % 6) + 6) % 6;
      if (stripe === 2 && m > 0.3) {
        r = 44;
        g = 236;
        b = 255;
      } else if (stripe === 3 && m > 0.48) {
        r = 168;
        g = 255;
        b = 62;
      } else if (stripe === 4 && m > 0.62) {
        r = 255;
        g = 232;
        b = 64;
      }

      put(data, i, Math.round(r), Math.round(g), Math.round(b));
    }
  }

  return { data, size };
}

export default generateCdPixels;
