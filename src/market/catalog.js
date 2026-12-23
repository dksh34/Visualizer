/**
 * MARKETPLACE catalog.
 *
 * Four categories:
 *   cd   — disc art (procedural colour schemes + stripe/ring/checker/vortex patterns)
 *   blob — SignalOrb colours AND shapes (orb / plasma / ring / jelly)
 *   viz  — radial equalizer style + palette
 *   bg   — backdrop. Either a `theme` (recolours the classic reactive
 *          layers) or a `component` (one of the 10 beat-reactive
 *          backdrop components driven by ReactiveBackdrop).
 *
 * Every item carries a human `desc` for its shop page.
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
  {
    id: 'cd-classic',
    type: 'cd',
    name: 'CLASSIC CHROME',
    cost: 0,
    scheme: null,
    desc: 'the free one that ships with the app. silver stripes, does its job, i still use it most days.',
  },
  {
    id: 'cd-gold',
    type: 'cd',
    name: 'GOLD RUSH',
    cost: 35,
    scheme: { rim: '#141005', hub: '#fff6d6', clear: '#96802c', data: '#ffd678', prism: ['#fff6be', '#e6aa28', '#78560a'] },
    desc: 'my friend said it looks like a chocolate coin so now i cant unsee it. still goes great with slow songs tho.',
  },
  {
    id: 'cd-magma',
    type: 'cd',
    name: 'MAGMA',
    cost: 45,
    scheme: { rim: '#160603', hub: '#ffe3d6', clear: '#a8503a', data: '#ff7a4a', prism: ['#ffd166', '#ff3d1f', '#5c1204'] },
    desc: 'made this while listening to something way too heavy for 2am. the red bands look genuinely angry.',
  },
  {
    id: 'cd-aqua',
    type: 'cd',
    name: 'AQUA DISC',
    cost: 45,
    scheme: { rim: '#03141a', hub: '#e6fdff', clear: '#3f97ad', data: '#6fe3ff', prism: ['#d6fbff', '#2cecff', '#0a5f78'] },
    desc: 'teal stripes, very refreshing?? sounds stupid but put it on with some chill hop and thank me later.',
  },
  {
    id: 'cd-violet',
    type: 'cd',
    name: 'VIOLET NIGHT',
    cost: 55,
    scheme: { rim: '#0d0316', hub: '#f6e6ff', clear: '#7a49b8', data: '#b98aff', prism: ['#ffd6f7', '#c65cff', '#4a10a8'] },
    desc: 'purple is just a good color. this is the pick for when its late, youre tired, and you dont care.',
  },
  {
    id: 'cd-blood',
    type: 'cd',
    name: 'BLOOD MOON',
    cost: 70,
    scheme: { rim: '#0a0203', hub: '#ffdada', clear: '#8a2233', data: '#d6334f', prism: ['#ff9aa8', '#ff2440', '#4a0410'] },
    desc: 'doom metal. thats the whole pitch. ok fine also good for horror soundtracks, whatever.',
  },
  {
    id: 'cd-retro',
    type: 'cd',
    name: 'RETRO CASSETTE',
    cost: 40,
    scheme: {
      pattern: 'rings',
      rim: '#1a1108',
      hub: '#fff3dd',
      clear: '#b08a52',
      data: '#e8c48a',
      prism: ['#ff9d4d', '#c66a2a', '#5c3a14'],
    },
    desc: 'fat rings, looks like a tape you found in your dads garage. i rewound it. you should too.',
  },
  {
    id: 'cd-modern',
    type: 'cd',
    name: 'MODERN VOID',
    cost: 50,
    scheme: {
      pattern: 'check',
      rim: '#050506',
      hub: '#f4f4f5',
      clear: '#3f3f46',
      data: '#a1a1aa',
      prism: ['#ffffff', '#71717a', '#18181b'],
    },
    desc: 'grey checkers, very clean, very serious. for when your playlist needs to look like a startup.',
  },
  {
    id: 'cd-vapor',
    type: 'cd',
    name: "VAPORWAVE '89",
    cost: 55,
    scheme: {
      pattern: 'stripe',
      rim: '#150a1f',
      hub: '#ffe6fa',
      clear: '#a86fd0',
      data: '#ff8ad8',
      prism: ['#7df3ff', '#ff5fa2', '#b892ff'],
    },
    desc: '80s mall aesthetic. i spent way too long getting the pink/blue mix right, hope someone notices.',
  },
  {
    id: 'cd-sunset',
    type: 'cd',
    name: 'SUNSET DRIVE',
    cost: 45,
    scheme: {
      pattern: 'rings',
      rim: '#1c0b06',
      hub: '#fff1d6',
      clear: '#d08a4a',
      data: '#ff9e52',
      prism: ['#ffd166', '#ff6b4a', '#ff3d8f'],
    },
    desc: 'mango and coral rings. good for driving nowhere with the windows down around 7pm.',
  },
  {
    id: 'cd-tokyo',
    type: 'cd',
    name: 'NEON TOKYO',
    cost: 65,
    scheme: {
      pattern: 'vortex',
      rim: '#06040f',
      hub: '#f6e6ff',
      clear: '#5b3fa8',
      data: '#c65cff',
      prism: ['#38f2ff', '#ff3df2', '#ffe840'],
    },
    desc: 'my favourite disc art tbh. the vortex sits there spinning all subtle until you actually look at it.',
  },
  {
    id: 'cd-arctic',
    type: 'cd',
    name: 'ARCTIC MIRROR',
    cost: 50,
    scheme: {
      pattern: 'stripe',
      rim: '#040d12',
      hub: '#f0fbff',
      clear: '#7fb4c8',
      data: '#bfe9ff',
      prism: ['#e6faff', '#7ce5ff', '#2b6f8e'],
    },
    desc: 'cold silver blues. pair it with ambient stuff and youll forget you have homework due.',
  },
  {
    id: 'cd-vinyl',
    type: 'cd',
    name: 'VINYL NOIR',
    cost: 60,
    scheme: {
      pattern: 'rings',
      rim: '#020203',
      hub: '#e8e2d0',
      clear: '#2c2c30',
      data: '#4a4a52',
      prism: ['#e6c25a', '#8a7a3a', '#101014'],
    },
    desc: 'tried to make it look like a real record. the gold ring is 1px wide, i measured, its perfect.',
  },

  /* -------------------------------------------------------------- BLOBS */
  { id: 'blob-og', type: 'blob', name: 'OG BLUE', cost: 0, color: '#2852f5', highlight: '#38f2ff', blobStyle: 'orb', desc: 'the default blue orb, been here since day one. changing it feels like betraying a friend.' },
  { id: 'blob-magenta', type: 'blob', name: 'MAGENTA DREAM', cost: 25, color: '#8f28f5', highlight: '#ff7ce5', blobStyle: 'orb', desc: 'pink rim glow, very dreamy. squishes harder on bass drops which is oddly satisfying.' },
  { id: 'blob-ember', type: 'blob', name: 'EMBER', cost: 40, color: '#f5561e', highlight: '#ffd166', blobStyle: 'orb', desc: 'orange core with a warm highlight. looks like a tiny sun throwing hands at your song.' },
  { id: 'blob-toxic', type: 'blob', name: 'TOXIC LIME', cost: 45, color: '#12a05a', highlight: '#c6ff5e', blobStyle: 'orb', desc: 'green. illegally green. it pulses like it knows something you dont.' },
  { id: 'blob-gold', type: 'blob', name: 'GOLD HOUR', cost: 60, color: '#a8761e', highlight: '#ffe98a', blobStyle: 'orb', desc: 'golden orb, very fancy. my mum said it looks like an egg yolk so now thats all i can see.' },
  { id: 'blob-vampire', type: 'blob', name: 'VAMPIRE', cost: 70, color: '#7a0f3a', highlight: '#ff3d8f', blobStyle: 'orb', desc: 'dark red with a neon pink rim. extremely dramatic, plays nice with anything horror-ish.' },
  { id: 'blob-ghost', type: 'blob', name: 'GHOST', cost: 85, color: '#43577a', highlight: '#dfeaff', blobStyle: 'orb', desc: 'barely there on purpose. for people who want the music and none of the decoration.' },
  { id: 'blob-plasma', type: 'blob', name: 'PLASMA CORE', cost: 55, color: '#12b8d8', highlight: '#b8fff6', blobStyle: 'plasma', desc: 'the surface actually churns like a star instead of just sitting there. worth the extra coins.' },
  { id: 'blob-ring', type: 'blob', name: 'HOLLOW HALO', cost: 65, color: '#8f28f5', highlight: '#ffd6f7', blobStyle: 'ring', desc: 'its a hoop. a glowing hoop. no planet inside. still cool, fight me.' },
  { id: 'blob-jelly', type: 'blob', name: 'JELLO', cost: 50, color: '#ff4f9a', highlight: '#ffe07a', blobStyle: 'jelly', desc: 'jelly shape, wobbles on every single note. i giggled the first time it worked, not ashamed.' },
  { id: 'blob-cyber', type: 'blob', name: 'CYBER MINT', cost: 45, color: '#0fbf8f', highlight: '#d6fff2', blobStyle: 'orb', desc: 'mint teal with an ice white shine. clean, cold, a bit too sensible for my taste honestly.' },
  { id: 'blob-solar', type: 'blob', name: 'SOLAR FLARE', cost: 75, color: '#ff7a1a', highlight: '#fff2c6', blobStyle: 'plasma', desc: 'this one overreacts to everything and i love it. plasma that literally flares up.' },
  { id: 'blob-abyss', type: 'blob', name: 'ABYSS', cost: 90, color: '#1b2a6b', highlight: '#7ce5ff', blobStyle: 'ring', desc: 'dark navy ring lit from below. feels like something deep down there is watching your playlist.' },

  /* ------------------------------------------------------ VISUALIZERS */
  { id: 'viz-classic', type: 'viz', name: 'CLASSIC RAINBOW', cost: 0, style: 'classic', palette: 'rainbow', desc: 'the original rainbow ring, everything else in here is a remix of it. free bc it had to be.' },
  { id: 'viz-spike', type: 'viz', name: 'NEON SPIKES', cost: 30, style: 'spike', palette: 'rainbow', desc: 'thin needles that snap out fast. best with drum n bass or anything with anger issues.' },
  { id: 'viz-gold', type: 'viz', name: 'GOLD CLASSIC', cost: 40, style: 'classic', palette: 'gold', desc: 'amber segments, classy. slow songs look weirdly expensive with this on.' },
  { id: 'viz-blocks', type: 'viz', name: 'MAGMA BLOCKS', cost: 50, style: 'blocks', palette: 'fire', desc: 'chunky slabs that rotate with the bass. like a wall of glowing dominoes waiting to fall.' },
  { id: 'viz-dots', type: 'viz', name: 'ICE ORBITS', cost: 55, style: 'dots', palette: 'ice', desc: 'little frost dots drifting around. subtle enough that i leave it on all day.' },
  { id: 'viz-toxic', type: 'viz', name: 'ACID SPIKES', cost: 65, style: 'spike', palette: 'toxic', desc: 'same needles, venomous green palette. i like this one more than neon spikes, dont tell anyone.' },
  { id: 'viz-mono', type: 'viz', name: 'GHOST WAVE', cost: 70, style: 'wave', palette: 'mono', desc: 'one white ribbon, no color, just vibes. for when the song is already sad enough on its own.' },
  { id: 'viz-wave', type: 'viz', name: 'SYNTH WAVE', cost: 75, style: 'wave', palette: 'synth', desc: 'purple liquid ribbon, straight out of 1984. put on some retrowave and pretend youre driving.' },
  { id: 'viz-vampire', type: 'viz', name: 'VAMPIRE ORBITS', cost: 80, style: 'dots', palette: 'vampire', desc: 'dark red dots with a hungry glow. they orbit around like theyre waiting for something.' },
  { id: 'viz-comet', type: 'viz', name: 'COMET CHASE', cost: 60, style: 'comet', palette: 'rainbow', desc: 'every band leaves a fading tail like a comet. fast songs turn into a whole meteor shower.' },
  { id: 'viz-petal', type: 'viz', name: 'PETAL BLOOM', cost: 65, style: 'petal', palette: 'candy', desc: 'candy colored petals that open on each beat. ironically my girlfriends favourite, i dont get it.' },
  { id: 'viz-split', type: 'viz', name: 'SPLIT BEAM', cost: 70, style: 'split', palette: 'rainbow', desc: 'bands snap apart into twin dashes of light. looks glitchy in the good way.' },
  { id: 'viz-gcomet', type: 'viz', name: 'GOLDEN COMET', cost: 75, style: 'comet', palette: 'gold', desc: 'gold comets over black. same idea as comet chase but fancy, like a meteor shower in a tux.' },
  { id: 'viz-sunset', type: 'viz', name: 'SUNSET WAVE', cost: 60, style: 'wave', palette: 'sunset', desc: 'rose to amber ribbon, golden hour colors. sounds cheesy but it fits evening playlists perfectly.' },
  { id: 'viz-neonpetal', type: 'viz', name: 'NEON PETALS', cost: 85, style: 'petal', palette: 'synth', desc: 'uv petals, synth colors, louder than petal bloom. for people who found petal bloom too cute.' },

  /* --------------------------------------------------------- BACKDROPS */
  {
    id: 'bg-cyan',
    type: 'bg',
    name: 'CYAN GRID',
    cost: 0,
    theme: { topo: '#38f2ff', ray: '#38f2ff', particle: '#ff7ce5', wave1: '#ffd9a8', wave2: '#ff5fa2', wave3: '#5b8cff' },
    desc: 'the original look of the app. cyan map lines, pink dust, warm ribbons at the bottom.',
  },
  {
    id: 'bg-magenta',
    type: 'bg',
    name: 'MAGENTA STORM',
    cost: 45,
    theme: { topo: '#ff3df2', ray: '#ff3df2', particle: '#38f2ff', wave1: '#ff9ad5', wave2: '#8b5bff', wave3: '#38f2ff' },
    desc: 'flips everything hot pink and electric blue. i mean everything. no survivors, as advertised.',
  },
  {
    id: 'bg-ember',
    type: 'bg',
    name: 'EMBER FIELD',
    cost: 55,
    theme: { topo: '#ff8a3d', ray: '#ff8a3d', particle: '#ffd166', wave1: '#ffd166', wave2: '#ff5f3d', wave3: '#8b2fd0' },
    desc: 'amber lines floating over warm dust. like a sunset thats pretending to be a topography map.',
  },
  {
    id: 'bg-acid',
    type: 'bg',
    name: 'ACID RAIN',
    cost: 60,
    theme: { topo: '#c6ff5e', ray: '#c6ff5e', particle: '#38f2ff', wave1: '#c6ff5e', wave2: '#2ee6a8', wave3: '#0b6b53' },
    desc: 'lime everywhere. i did think it looked slightly illegal when i made it, still does honestly.',
  },
  {
    id: 'bg-ocean',
    type: 'bg',
    name: 'DEEP OCEAN',
    cost: 80,
    theme: { topo: '#5b8cff', ray: '#5b8cff', particle: '#7ce5ff', wave1: '#7ce5ff', wave2: '#5b8cff', wave3: '#2b2f9e' },
    desc: 'deep blues with glowing particles, proper deep sea vibes. headphones recommended, trust me.',
  },
  {
    id: 'bg-dotfield',
    type: 'bg',
    name: 'DOT FIELD',
    cost: 60,
    component: 'DotField',
    base: { gradientFrom: '#1b6bff', gradientTo: '#ff7ce5', dotRadius: 1.6, dotSpacing: 13, glowColor: '#ffffff' },
    desc: 'a lens of dots that bulges and twists, and the lens hops to a new corner on every beat.',
  },
  {
    id: 'bg-dotgrid',
    type: 'bg',
    name: 'DOT GRID',
    cost: 70,
    component: 'DotGrid',
    base: { dotSize: 5, gap: 16, baseColor: '#2a2740', activeColor: '#e9f6ff', shape: 'circle' },
    desc: 'a grid of dots with shockwaves rolling out of the middle on each kick. simple, weirdly addictive.',
  },
  {
    id: 'bg-microslats',
    type: 'bg',
    name: 'MICRO SLATS',
    cost: 70,
    component: 'MicroSlats',
    base: { preset: 'swell', color: '#38f2ff', glintColor: '#ffffff', backgroundColor: '#04060c', speed: 0.6, chop: 0.55, stretch: 0, glint: 0.7 },
    desc: 'thin slats that swell and glint like a curtain in wind. soft mode looks great on ballads.',
  },
  {
    id: 'bg-neonglyphs',
    type: 'bg',
    name: 'NEON GLYPHS',
    cost: 75,
    component: 'NeonGlyphs',
    base: { colors: ['#38f2ff', '#ff3df2', '#c6ff5e', '#7ce5ff'], cellSize: 16, depth: 12 },
    desc: 'code raining down, and it scrambles itself every time the snare hits. yes i watched the movie.',
  },
  {
    id: 'bg-acidsquares',
    type: 'bg',
    name: 'ACID SQUARES',
    cost: 80,
    component: 'AcidSquares',
    base: { color: '#12101a', accentColor: '#ff4fb8', secondaryColor: '#3b6bff', detail: 'medium' },
    desc: 'glossy tiles pulsing randomly, no two kicks land in the same spot. pure chaos, my fav bg tbh.',
  },
  {
    id: 'bg-liquidchrome',
    type: 'bg',
    name: 'LIQUID CHROME',
    cost: 85,
    component: 'LiquidChrome',
    base: { color: '#8ea8c0', detail: 4 },
    desc: 'liquid metal sloshing around. the harder the track hits, the angrier it gets.',
  },
  {
    id: 'bg-magicrings',
    type: 'bg',
    name: 'MAGIC RINGS',
    cost: 85,
    component: 'MagicRings',
    base: { color: '#38f2ff', colorTwo: '#ff3df2', ringCount: 6, motion: 'pulse', baseRadius: 0.34, radiusStep: 0.1 },
    desc: 'neon rings spawn and burst in random spots on every beat. it never repeats, i checked.',
  },
  {
    id: 'bg-ballpit',
    type: 'bg',
    name: 'BALL PIT',
    cost: 95,
    component: 'Ballpit',
    base: { colors: ['#38f2ff', '#ff3df2', '#ffffff', '#c6ff5e'], count: 160, minSize: 0.4, maxSize: 0.95, material: 'satin' },
    desc: '160 balls bouncing under a strobe light. its a ball pit. thats the entire pitch.',
  },
  {
    id: 'bg-ferrofluid',
    type: 'bg',
    name: 'FERROFLUID',
    cost: 100,
    component: 'Ferrofluid',
    base: { colors: ['#0b1220', '#2cecff', '#ff5fd2'], scale: 1.6, sharpness: 2.5 },
    desc: 'black magnetic goo that rears into spikes on every kick. actual physics, kind of proud of this one.',
  },
  {
    id: 'bg-lightfall',
    type: 'bg',
    name: 'LIGHTFALL',
    cost: 110,
    component: 'Lightfall',
    base: { colors: ['#38f2ff', '#ff3df2', '#ffffff'], backgroundColor: '#04060c', streakCount: 2, streakLength: 1, streakWidth: 0.8 },
    desc: 'light streaks falling from the top. how much falls and how fast is all tied to the track, my favourite one to code.',
  },
];

export const DEFAULT_OWNED = ITEMS.filter((i) => i.cost === 0).map((i) => i.id);

export const DEFAULT_EQUIPPED = { cd: 'cd-classic', blob: 'blob-og', viz: 'viz-classic', bg: 'bg-cyan' };

/** Fallback backdrop theme (same as bg-cyan) if a saved id goes stale. */
export const DEFAULT_BG_THEME = ITEMS.find((i) => i.id === 'bg-cyan').theme;

const INDEX = new Map(ITEMS.map((i) => [i.id, i]));

export function itemById(id) {
  return INDEX.get(id) || null;
}

export function itemsOfType(type) {
  return ITEMS.filter((i) => i.type === type);
}

export default ITEMS;
