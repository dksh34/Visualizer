/**
 * Colour palettes for the radial equalizer ("rainbow thingys").
 * A visualiser item = one drawing style + one palette.
 */

export const PALETTES = {
  rainbow: { kind: 'rainbow', spread: 1.7 },
  fire: { kind: 'range', from: 6, to: 54, drift: 0.18 },
  ice: { kind: 'range', from: 176, to: 214, drift: 0.14 },
  synth: { kind: 'range', from: 272, to: 330, drift: 0.16 },
  gold: { kind: 'range', from: 34, to: 56, drift: 0.1 },
  toxic: { kind: 'range', from: 92, to: 148, drift: 0.14 },
  vampire: { kind: 'range', from: 330, to: 358, drift: 0.16 },
  ocean: { kind: 'range', from: 190, to: 250, drift: 0.14 },
  mono: { kind: 'range', from: 186, to: 206, drift: 0.1, sat: 45 },
  candy: { kind: 'range', from: 300, to: 358, drift: 0.2 },
  sunset: { kind: 'range', from: 340, to: 400, drift: 0.12 },
};

/** Hue for bar `i` of `count`, given its value `v` and the running hue phase. */
export function hueFor(paletteId, i, count, v, colorPhase) {
  const p = PALETTES[paletteId] || PALETTES.rainbow;
  if (p.kind === 'rainbow') {
    return (colorPhase + (i / Math.max(1, count)) * 360 * p.spread) % 360;
  }
  const t = count > 1 ? i / (count - 1) : 0;
  const base = p.from + (p.to - p.from) * t;
  return (base + colorPhase * (p.drift ?? 0.14)) % 360;
}

/** Saturation for a palette (mono-style palettes dial it down). */
export function paletteSat(paletteId) {
  return PALETTES[paletteId]?.sat ?? 100;
}

export default PALETTES;
