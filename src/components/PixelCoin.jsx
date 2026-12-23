/**
 * PixelCoin — the marketplace's currency mark, drawn by hand as a 13×13
 * pixel sprite (circle mask + shading passes, no image assets).
 *
 *   o = dark rim        g = gold body
 *   w = hot highlight   l = light gold / d = shade
 *   s = star cut-out in the middle
 */
const SIZE = 13;
const C = 6;
const R2 = 38.5; // radius² of the coin disc (~6.2px)

const COLORS = {
  o: '#6b3a06',
  g: '#f7b500',
  l: '#ffd84d',
  w: '#fff6c2',
  d: '#c98a00',
  s: '#a36200',
};

const inside = (x, y) =>
  x >= 0 && y >= 0 && x < SIZE && y < SIZE && (x - C) ** 2 + (y - C) ** 2 <= R2;

const buildPixels = () => {
  const px = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (!inside(x, y)) continue;
      const edge =
        !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const d2 = (x - C) ** 2 + (y - C) ** 2;
      let c;
      if (edge) c = COLORS.o;
      else if (Math.abs(x - C) + Math.abs(y - C) <= 2) c = COLORS.s; // ✦ star
      else if (x <= C && y <= C) c = d2 >= 24 && x <= 4 && y <= 4 ? COLORS.w : d2 >= 18 ? COLORS.l : COLORS.g;
      else if (x >= C && y >= C) c = d2 >= 18 ? COLORS.d : COLORS.g;
      else c = COLORS.g;
      px.push({ x, y, c });
    }
  }
  return px;
};

const PIXELS = buildPixels();

export default function PixelCoin({ size = 16, className = '', bob = false, title }) {
  return (
    <svg
      className={`pixel-coin${bob ? ' pixel-coin--bob' : ''}${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
    >
      {PIXELS.map((p) => (
        <rect key={`${p.x}:${p.y}`} x={p.x} y={p.y} width={1} height={1} fill={p.c} />
      ))}
    </svg>
  );
}
