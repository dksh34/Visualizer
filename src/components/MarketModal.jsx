import { useEffect, useMemo, useState } from 'react';
import TiltedCard from './TiltedCard';
import { TABS, itemsOfType, itemById, REWARD_PER_SONG } from '../market/catalog';
import { hueFor, paletteSat } from '../engine/palettes';
import { cdArtDataUrl } from '../engine/cdArt';
import { itemShots } from '../market/shots';
import ReactiveBackdrop from './backdrops/ReactiveBackdrop';

const TAU = Math.PI * 2;
const DEFAULT_CD = `${import.meta.env.BASE_URL}cd.png`;

/* ------------------------------------------------------------- previews */

function VizPreview({ style, palette, size = 76, intensity = 1 }) {
  const c = size / 2;
  const r0 = Math.round(size * 0.185);
  const maxLen = Math.round(size * 0.25);
  const n = 36;

  const bars = Array.from({ length: n }, (_, i) => {
    const v = Math.min(
      1,
      (0.26 + 0.74 * Math.abs(Math.sin(i * 0.9) * 0.62 + Math.sin(i * 0.31 + 1.2) * 0.38)) * intensity
    );
    const a = -Math.PI / 2 + (i / n) * TAU;
    const color = `hsl(${hueFor(palette, i, n, v, 0).toFixed(1)},100%,62%)`;
    return {
      i,
      v,
      a,
      color,
      len: v * maxLen,
      cos: Math.cos(a),
      sin: Math.sin(a),
      base: [c + Math.cos(a) * r0, c + Math.sin(a) * r0],
      tip: [c + Math.cos(a) * (r0 + v * maxLen), c + Math.sin(a) * (r0 + v * maxLen)],
    };
  });

  const midColor = `hsl(${hueFor(palette, Math.floor(n / 2), n, 0.6, 0).toFixed(1)},100%,64%)`;
  const sat = paletteSat(palette);
  const px = (v) => Math.max(0, Math.min(size, v));

  let shape = null;
  if (style === 'spike') {
    shape = bars.map((b) => (
      <line key={b.i} x1={b.base[0]} y1={b.base[1]} x2={b.tip[0]} y2={b.tip[1]} stroke={b.color} strokeWidth="1.6" />
    ));
  } else if (style === 'dots') {
    shape = bars.map((b) => (
      <g key={b.i}>
        <circle cx={b.base[0] + (b.tip[0] - b.base[0]) * 0.55} cy={b.base[1] + (b.tip[1] - b.base[1]) * 0.55} r="1.4" fill={b.color} opacity="0.45" />
        <circle cx={b.tip[0]} cy={b.tip[1]} r="2.2" fill={b.color} />
      </g>
    ));
  } else if (style === 'wave') {
    const pts = bars.map((b) => `${b.tip[0].toFixed(1)},${b.tip[1].toFixed(1)}`).join(' ');
    shape = (
      <g>
        <polygon points={pts} fill={midColor} fillOpacity="0.12" stroke={midColor} strokeWidth="1.2" />
        {bars
          .filter((b) => b.v > 0.5)
          .map((b) => (
            <circle key={b.i} cx={b.tip[0]} cy={b.tip[1]} r="1.3" fill={b.color} />
          ))}
      </g>
    );
  } else if (style === 'blocks') {
    shape = bars.map((b) => (
      <rect
        key={b.i}
        x={r0}
        y={-2.4}
        width={Math.max(2, b.len)}
        height="4.8"
        fill={b.color}
        transform={`rotate(${((b.a * 180) / Math.PI).toFixed(1)} ${c} ${c})`}
      />
    ));
  } else if (style === 'comet') {
    shape = bars.map((b) => {
      const steps = Math.max(2, Math.round(b.v * 9));
      const out = [];
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const rr = r0 + b.len * t;
        const size2 = t > 0.85 ? 2.4 : t > 0.5 ? 1.6 : 1;
        out.push(
          <rect
            key={`${b.i}-${s}`}
            x={px(c + b.cos * rr - size2 / 2)}
            y={px(c + b.sin * rr - size2 / 2)}
            width={size2}
            height={size2}
            fill={b.color}
            opacity={0.15 + t * 0.85}
          />
        );
      }
      return out;
    });
  } else if (style === 'petal') {
    const half = (TAU / n) * 0.42;
    shape = bars.map((b) => {
      const pt = (ang, rr) => `${(c + Math.cos(ang) * rr).toFixed(1)},${(c + Math.sin(ang) * rr).toFixed(1)}`;
      return (
        <polygon
          key={b.i}
          points={`${pt(b.a - half, r0)} ${pt(b.a, r0 + Math.max(3, b.len))} ${pt(b.a + half, r0)}`}
          fill={b.color}
          fillOpacity="0.82"
          stroke={b.color}
          strokeWidth="0.7"
        />
      );
    });
  } else if (style === 'split') {
    shape = bars.map((b) => {
      const len = Math.max(4, b.len);
      const d1 = len * 0.42;
      const d2 = len * 0.3;
      const gap = len * 0.14;
      const seg = (r0a, r0b, key) => (
        <line
          key={`${b.i}-${key}`}
          x1={c + b.cos * r0a}
          y1={c + b.sin * r0a}
          x2={c + b.cos * r0b}
          y2={c + b.sin * r0b}
          stroke={b.color}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      );
      return [seg(r0, r0 + d1, 'a'), seg(r0 + d1 + gap, r0 + d1 + gap + d2, 'b')];
    });
  } else {
    shape = bars.map((b) => (
      <rect key={b.i} x={b.tip[0] - 1.7} y={b.tip[1] - 1.7} width="3.4" height="3.4" fill={b.color} />
    ));
  }

  return (
    <svg className="market-preview" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={c} cy={c} r={r0 - 3} fill="rgba(4,6,12,0.85)" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
      {shape}
    </svg>
  );
}

function ItemPreview({ item, shots }) {
  if (item.type === 'cd') {
    return (
      <img
        className="market-preview market-preview--cd"
        src={item.scheme ? cdArtDataUrl(item.scheme, 96) : DEFAULT_CD}
        alt=""
        draggable={false}
      />
    );
  }
  if (item.type === 'blob') {
    return (
      <span
        className={`market-preview market-preview--blob${item.blobStyle === 'ring' ? ' is-ring' : ''}`}
        style={{ background: `radial-gradient(circle at 32% 28%, ${item.highlight} 0%, ${item.color} 62%, #04060c 100%)` }}
      />
    );
  }
  if (item.type === 'viz') {
    return <VizPreview style={item.style} palette={item.palette} />;
  }
  if (item.component && shots?.[0]) {
    return <img className="market-preview market-preview--shot" src={shots[0]} alt="" draggable={false} />;
  }
  const t = item.theme;
  return (
    <span
      className="market-preview market-preview--bg"
      style={{
        background: `linear-gradient(155deg, ${t.topo} 0%, ${t.wave3} 48%, ${t.wave2} 72%, #06060c 100%)`,
      }}
    />
  );
}

/* ------------------------------------------------------------ detail hero */

function DetailHero({ item, shots, shot, metrics, isLive }) {
  // live WebGL hero only for component backdrops — everything else shows
  // the selected carousel still (cheap, crisp, no extra contexts)
  if (item.component) {
    return (
      <div className="market-hero market-hero--live">
        <ReactiveBackdrop item={item} metrics={metrics} isLive={isLive} />
      </div>
    );
  }

  const src = shots[shot] || shots[0];
  if (item.type === 'viz') {
    return (
      <div className="market-hero market-hero--center">
        <div className="market-hero__vizfloat">
          <VizPreview style={item.style} palette={item.palette} size={150} intensity={0.55 + shot * 0.25} />
        </div>
      </div>
    );
  }
  if (item.type === 'cd') {
    return (
      <div className="market-hero market-hero--center">
        <img className="market-hero__disc" src={src} alt="" draggable={false} />
      </div>
    );
  }
  return (
    <div className="market-hero">
      <img className="market-hero__img" src={src} alt="" draggable={false} />
    </div>
  );
}

/* ----------------------------------------------------------------- modal */

export default function MarketModal({ wallet, owned, equipped, onBuy, onEquip, onClose, metrics, isLive }) {
  const [tab, setTab] = useState('cd');
  const [detailId, setDetailId] = useState(null);
  const [shot, setShot] = useState(0);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      if (detailId) setDetailId(null);
      else onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, detailId]);

  useEffect(() => setShot(0), [detailId]);

  const list = itemsOfType(tab);
  const ownedSet = new Set(owned);
  const detail = detailId ? itemById(detailId) : null;
  const shots = useMemo(() => (detail ? itemShots(detail) : []), [detail]);

  const actionFor = (item) => {
    const isOwned = ownedSet.has(item.id);
    const isEquipped = equipped[item.type] === item.id;
    if (isEquipped) return { label: 'EQUIPPED', kind: 'equipped', disabled: true };
    if (isOwned) return { label: 'EQUIP', kind: 'equip' };
    return { label: `BUY ${item.cost}✦`, kind: 'buy' };
  };

  const handleAction = (item) => {
    const action = actionFor(item);
    if (action.disabled) return;
    if (action.kind === 'equip') onEquip?.(item);
    else onBuy?.(item);
  };

  const typeLabel = { cd: 'CD ART', blob: 'BLOB', viz: 'VISUALIZER', bg: 'BACKDROP' }[detail?.type] || '';
  const detailAction = detail ? actionFor(detail) : null;

  return (
    <div className="modal-backdrop modal-backdrop--market" onClick={onClose} role="dialog" aria-modal="true" aria-label="Shop">
      <div className="modal-card-wrap" onClick={(e) => e.stopPropagation()}>
        <TiltedCard
          imageSrc={null}
          altText=""
          containerWidth="min(680px, 95vw)"
          containerHeight="min(660px, 90vh)"
          imageWidth="min(680px, 95vw)"
          imageHeight="min(660px, 90vh)"
          rotateAmplitude={4}
          glare={0.4}
          shadow={0.7}
          radius={0}
          className="card-market"
        >
          <div className="panel panel--market">
            <div className="panel-head panel-head--row">
              <div>
                <span className="panel-kicker">EARN ✦ BY LISTENING</span>
                <h2 className="panel-title">THE SHOP</h2>
              </div>
              <div className="market-head-right">
                <span className="market-wallet" title="Coins from finished songs">
                  ✦ {wallet.credits}
                </span>
                <span className="market-wallet market-wallet--played" title="Songs played">
                  ▶ {wallet.songsPlayed} PLAYED
                </span>
                <button
                  type="button"
                  className="icon-close cursor-target"
                  data-cursor-label="CLOSE"
                  onClick={onClose}
                  aria-label="Close marketplace"
                >
                  ✕
                </button>
              </div>
            </div>

            {!detail && (
              <nav className="market-tabs" aria-label="Marketplace categories">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`market-tab cursor-target${tab === t.key ? ' is-active' : ''}`}
                    data-cursor-label={t.label}
                    onClick={() => setTab(t.key)}
                  >
                    {t.label}
                    <span className="market-tab__count">{itemsOfType(t.key).length}</span>
                  </button>
                ))}
              </nav>
            )}

            {detail ? (
              <div className="market-detail" key={detail.id}>
                <button
                  type="button"
                  className="link-back market-detail__back cursor-target"
                  data-cursor-label="BACK"
                  onClick={() => setDetailId(null)}
                >
                  ← ALL {TABS.find((t) => t.key === tab)?.label || 'ITEMS'}
                </button>

                <div className="market-detail__info">
                  <div className="market-detail__tags">
                    <span className="market-chip">{typeLabel}</span>
                    <span className={`market-chip market-chip--state is-${detailAction.kind}`}>
                      {detailAction.kind === 'buy' ? `${detail.cost} ✦` : detailAction.kind === 'equip' ? 'OWNED' : 'IN USE'}
                    </span>
                  </div>
                  <h3 className="market-detail__name">{detail.name}</h3>
                  <p className="market-detail__desc">{detail.desc}</p>
                  <button
                    type="button"
                    className={`market-detail__action is-${detailAction.kind} cursor-target`}
                    data-cursor-label={detailAction.label}
                    disabled={detailAction.disabled}
                    onClick={() => handleAction(detail)}
                  >
                    {detailAction.label}
                  </button>
                </div>

                <div className="market-detail__preview">
                  <DetailHero item={detail} shots={shots} shot={shot} metrics={metrics} isLive={isLive} />

                  <div className="market-strip" role="list" aria-label="Item shots">
                    {shots.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        className={`market-strip__cell cursor-target${i === shot ? ' is-on' : ''}`}
                        data-cursor-label={`SHOT ${i + 1}`}
                        onClick={() => setShot(i)}
                        aria-label={`Shot ${i + 1}`}
                      >
                        <img src={src} alt="" draggable={false} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="market-grid" key={tab}>
                {list.map((item) => {
                  const action = actionFor(item);
                  const shots0 = item.component ? itemShots(item) : null;
                  return (
                    <article
                      key={item.id}
                      className={`market-item cursor-target${action.kind === 'equipped' ? ' is-equipped' : action.kind === 'equip' ? ' is-owned' : ''}`}
                      data-cursor-label="VIEW"
                      onClick={() => setDetailId(item.id)}
                    >
                      <div className="market-item__preview">
                        <ItemPreview item={item} shots={shots0} />
                      </div>
                      <div className="market-item__body">
                        <span className="market-item__name">{item.name}</span>
                        <span className="market-item__cost">
                          {action.kind === 'buy' ? `${item.cost} ✦` : action.kind === 'equip' ? 'OWNED' : 'IN USE'}
                        </span>
                      </div>
                      <p className="market-item__desc">{item.desc}</p>
                      <button
                        type="button"
                        className={`market-item__action is-${action.kind}`}
                        disabled={action.disabled}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAction(item);
                        }}
                      >
                        {action.label}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="market-foot">
              <span className="hint">LISTEN 15s+ TO A SONG AND YOU POCKET ✦ {REWARD_PER_SONG}. THAT&apos;S THE WHOLE ECONOMY.</span>
            </div>
          </div>
        </TiltedCard>
      </div>
    </div>
  );
}
