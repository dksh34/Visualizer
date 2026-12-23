/**
 * MARKETPLACE catalog.
 *
 * Four categories:
 *   cd   — disc art (procedural colour schemes)
 *   blob — SignalOrb colours (the "blue blob")
 *   viz  — radial equalizer style + palette (the "rainbow thingys")
 *   bg   — sound-sensitive backdrop theme. `theme` recolors the existing
 *          reactive backdrops; a future item can instead carry an `image`
 *          url and it will be rendered as an extra reactive layer.
 *
 * Items with cost 0 are owned from the start.
 */

export const REWARD_PER_SONG = 10;
export const STARTING_CREDITS = 50;
export const MIN_PLAY_SECONDS = 15; // a track counts as "played" after this much listening

export const TABS = [
  { key: 'cd', label: 'CD ART' },
  { key: 'blob', label: 'BLOBS' },
  { key: 'viz', label: 'VISUALIZERS' },
  { key: 'bg', label: 'BACKDROPS' },
];

export const ITEMS = [
  /* ------------------------------------------------------------- CD ART */
  { id: 'cd-classic', type: 'cd', name: 'CLASSIC CHROME', cost: 0, scheme: null },
  {
    id: 'cd-gold',
    type: 'cd',
    name: 'GOLD RUSH',
    cost: 35,
    scheme: { rim: '#141005', hub: '#fff6d6', clear: '#96802c', data: '#ffd678', prism: ['#fff6be', '#e6aa28', '#78560a'] },
  },
  {
    id: 'cd-magma',
    type: 'cd',
    name: 'MAGMA',
    cost: 45,
    scheme: { rim: '#160603', hub: '#ffe3d6', clear: '#a8503a', data: '#ff7a4a', prism: ['#ffd166', '#ff3d1f', '#5c1204'] },
  },
  {
    id: 'cd-aqua',
    type: 'cd',
    name: 'AQUA DISC',
    cost: 45,
    scheme: { rim: '#03141a', hub: '#e6fdff', clear: '#3f97ad', data: '#6fe3ff', prism: ['#d6fbff', '#2cecff', '#0a5f78'] },
  },
  {
    id: 'cd-violet',
    type: 'cd',
    name: 'VIOLET NIGHT',
    cost: 55,
    scheme: { rim: '#0d0316', hub: '#f6e6ff', clear: '#7a49b8', data: '#b98aff', prism: ['#ffd6f7', '#c65cff', '#4a10a8'] },
  },
  {
    id: 'cd-blood',
    type: 'cd',
    name: 'BLOOD MOON',
    cost: 70,
    scheme: { rim: '#0a0203', hub: '#ffdada', clear: '#8a2233', data: '#d6334f', prism: ['#ff9aa8', '#ff2440', '#4a0410'] },
  },

  /* -------------------------------------------------------------- BLOBS */
  { id: 'blob-og', type: 'blob', name: 'OG BLUE', cost: 0, color: '#2852f5', highlight: '#38f2ff' },
  { id: 'blob-magenta', type: 'blob', name: 'MAGENTA DREAM', cost: 25, color: '#8f28f5', highlight: '#ff7ce5' },
  { id: 'blob-ember', type: 'blob', name: 'EMBER', cost: 40, color: '#f5561e', highlight: '#ffd166' },
  { id: 'blob-toxic', type: 'blob', name: 'TOXIC LIME', cost: 45, color: '#12a05a', highlight: '#c6ff5e' },
  { id: 'blob-gold', type: 'blob', name: 'GOLD HOUR', cost: 60, color: '#a8761e', highlight: '#ffe98a' },
  { id: 'blob-vampire', type: 'blob', name: 'VAMPIRE', cost: 70, color: '#7a0f3a', highlight: '#ff3d8f' },
  { id: 'blob-ghost', type: 'blob', name: 'GHOST', cost: 85, color: '#43577a', highlight: '#dfeaff' },

  /* ------------------------------------------------------ VISUALIZERS */
  { id: 'viz-classic', type: 'viz', name: 'CLASSIC RAINBOW', cost: 0, style: 'classic', palette: 'rainbow' },
  { id: 'viz-spike', type: 'viz', name: 'NEON SPIKES', cost: 30, style: 'spike', palette: 'rainbow' },
  { id: 'viz-gold', type: 'viz', name: 'GOLD CLASSIC', cost: 40, style: 'classic', palette: 'gold' },
  { id: 'viz-blocks', type: 'viz', name: 'MAGMA BLOCKS', cost: 50, style: 'blocks', palette: 'fire' },
  { id: 'viz-dots', type: 'viz', name: 'ICE ORBITS', cost: 55, style: 'dots', palette: 'ice' },
  { id: 'viz-toxic', type: 'viz', name: 'ACID SPIKES', cost: 65, style: 'spike', palette: 'toxic' },
  { id: 'viz-mono', type: 'viz', name: 'GHOST WAVE', cost: 70, style: 'wave', palette: 'mono' },
  { id: 'viz-wave', type: 'viz', name: 'SYNTH WAVE', cost: 75, style: 'wave', palette: 'synth' },
  { id: 'viz-vampire', type: 'viz', name: 'VAMPIRE ORBITS', cost: 80, style: 'dots', palette: 'vampire' },

  /* --------------------------------------------------------- BACKDROPS */
  {
    id: 'bg-cyan',
    type: 'bg',
    name: 'CYAN GRID',
    cost: 0,
    theme: { topo: '#38f2ff', ray: '#38f2ff', particle: '#ff7ce5', wave1: '#ffd9a8', wave2: '#ff5fa2', wave3: '#5b8cff' },
  },
  {
    id: 'bg-magenta',
    type: 'bg',
    name: 'MAGENTA STORM',
    cost: 45,
    theme: { topo: '#ff3df2', ray: '#ff3df2', particle: '#38f2ff', wave1: '#ff9ad5', wave2: '#8b5bff', wave3: '#38f2ff' },
  },
  {
    id: 'bg-ember',
    type: 'bg',
    name: 'EMBER FIELD',
    cost: 55,
    theme: { topo: '#ff8a3d', ray: '#ff8a3d', particle: '#ffd166', wave1: '#ffd166', wave2: '#ff5f3d', wave3: '#8b2fd0' },
  },
  {
    id: 'bg-acid',
    type: 'bg',
    name: 'ACID RAIN',
    cost: 60,
    theme: { topo: '#c6ff5e', ray: '#c6ff5e', particle: '#38f2ff', wave1: '#c6ff5e', wave2: '#2ee6a8', wave3: '#0b6b53' },
  },
  {
    id: 'bg-ocean',
    type: 'bg',
    name: 'DEEP OCEAN',
    cost: 80,
    theme: { topo: '#5b8cff', ray: '#5b8cff', particle: '#7ce5ff', wave1: '#7ce5ff', wave2: '#5b8cff', wave3: '#2b2f9e' },
  },
];

export const DEFAULT_OWNED = ITEMS.filter((i) => i.cost === 0).map((i) => i.id);

export const DEFAULT_EQUIPPED = { cd: 'cd-classic', blob: 'blob-og', viz: 'viz-classic', bg: 'bg-cyan' };

const INDEX = new Map(ITEMS.map((i) => [i.id, i]));

export function itemById(id) {
  return INDEX.get(id) || null;
}

export function itemsOfType(type) {
  return ITEMS.filter((i) => i.type === type);
}

export default ITEMS;
