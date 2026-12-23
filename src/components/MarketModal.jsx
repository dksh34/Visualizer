import { useEffect, useState } from 'react';
import TiltedCard from './TiltedCard';
import { TABS, itemsOfType, REWARD_PER_SONG } from '../market/catalog';
import { hueFor } from '../engine/palettes';
import { cdArtDataUrl } from '../engine/cdArt';

const TAU = Math.PI * 2;
const DEFAULT_CD = `${import.meta.env.BASE_URL}cd.png`;

/* ------------------------------------------------------------- previews */

function VizPreview({ style, palette }) {
  const size = 76;
  const c = size / 2;
  const r0 = 14;
  const maxLen = 19;
  const n = 36;

  const bars = Array.from({ length: n }, (_, i) => {
    const v = 0.26 + 0.74 * Math.abs(Math.sin(i * 0.9) * 0.62 + Math.sin(i * 0.31 + 1.2) * 0.38);
    const a = -Math.PI / 2 + (i / n) * TAU;
    const color = `hsl(${hueFor(palette, i, n, v, 0).toFixed(1)},100%,62%)`;
    return {
      i,
      v,
      a,
      color,
      len: v * maxLen,
      base: [c + Math.cos(a) * r0, c + Math.sin(a) * r0],
      tip: [c + Math.cos(a) * (r0 + v * maxLen), c + Math.sin(a) * (r0 + v * maxLen)],
    };
  });

  const midColor = `hsl(${hueFor(palette, Math.floor(n / 2), n, 0.6, 0).toFixed(1)},100%,64%)`;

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

function ItemPreview({ item }) {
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
        className="market-preview market-preview--blob"
        style={{ background: `radial-gradient(circle at 32% 28%, ${item.highlight} 0%, ${item.color} 62%, #04060c 100%)` }}
      />
    );
  }
  if (item.type === 'viz') {
    return <VizPreview style={item.style} palette={item.palette} />;
  }
  const t = item.theme;
  return (
    <span
      className="market-preview market-preview--bg"
      style={{
        background: item.image
          ? `url(${item.image}) center/cover`
          : `linear-gradient(155deg, ${t.topo} 0%, ${t.wave3} 48%, ${t.wave2} 72%, #06060c 100%)`,
      }}
    />
  );
}

/* ----------------------------------------------------------------- modal */

export default function MarketModal({ wallet, owned, equipped, onBuy, onEquip, onClose }) {
  const [tab, setTab] = useState('cd');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const list = itemsOfType(tab);
  const ownedSet = new Set(owned);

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

  return (
    <div className="modal-backdrop modal-backdrop--market" onClick={onClose} role="dialog" aria-modal="true" aria-label="Marketplace">
      <div className="modal-card-wrap" onClick={(e) => e.stopPropagation()}>
        <TiltedCard
          imageSrc={null}
          altText=""
          containerWidth="min(660px, 95vw)"
          containerHeight="min(620px, 88vh)"
          imageWidth="min(660px, 95vw)"
          imageHeight="min(620px, 88vh)"
          rotateAmplitude={4}
          glare={0.4}
          shadow={0.7}
          radius={0}
          className="card-market"
        >
          <div className="panel panel--market">
            <div className="panel-head panel-head--row">
              <div>
                <span className="panel-kicker">MARKETPLACE</span>
                <h2 className="panel-title">DISC MARKET</h2>
              </div>
              <div className="market-head-right">
                <span className="market-wallet" title="Credits earned by playing songs">
                  ✦ {wallet.credits}
                </span>
                <span className="market-wallet market-wallet--played" title="Songs played">
                  ▶ {wallet.songsPlayed}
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
                </button>
              ))}
            </nav>

            <div className="market-grid" key={tab}>
              {list.map((item) => {
                const action = actionFor(item);
                return (
                  <article
                    key={item.id}
                    className={`market-item cursor-target${action.kind === 'equipped' ? ' is-equipped' : action.kind === 'equip' ? ' is-owned' : ''}`}
                    data-cursor-label={action.label}
                    onClick={() => handleAction(item)}
                  >
                    <div className="market-item__preview">
                      <ItemPreview item={item} />
                    </div>
                    <div className="market-item__body">
                      <span className="market-item__name">{item.name}</span>
                      <span className="market-item__cost">
                        {action.kind === 'buy' ? `${item.cost} ✦` : action.kind === 'equip' ? 'OWNED' : 'IN USE'}
                      </span>
                    </div>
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

            <div className="market-foot">
              <span className="hint">EARN ✦ {REWARD_PER_SONG} PER SONG PLAYED — FINISH A TRACK TO BANK IT</span>
            </div>
          </div>
        </TiltedCard>
      </div>
    </div>
  );
}
