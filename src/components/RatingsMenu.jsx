import { useEffect, useState } from 'react';
import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import StarIcon from './StarIcon';
import PixelCoin from './PixelCoin';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function RatingsMenu({
  open,
  ratings,
  onToggle,
  onClose,
  onClear,
  onShop,
  onAddFiles,
  onCdFile,
}) {
  const [drop, setDrop] = useState(false);
  const count = ratings.length;
  const avg = count
    ? (ratings.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / count).toFixed(1)
    : '0.0';

  /* Escape closes the dropdown first, then the drawer */
  useEffect(() => {
    if (!drop) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDrop(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drop]);

  const run = (fn) => {
    setDrop(false);
    fn?.();
  };

  return (
    <>
      <div className="hamburger-slot">
        <button
          type="button"
          className={`specular-button btn-pixel btn-pixel--menu cursor-target${drop ? ' is-open' : ''}`}
          data-cursor-label={drop ? 'CLOSE' : 'MENU'}
          onClick={() => setDrop((v) => !v)}
          aria-label="Menu"
          aria-expanded={drop}
        >
          <span className="menu-glyph" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {count > 0 && <span className="menu-badge">{count}</span>}
        </button>

        {drop && (
          <>
            <div className="menu-drop-veil" onClick={() => setDrop(false)} />
            <div className="menu-drop" role="menu" aria-label="Main menu">
              <button
                type="button"
                role="menuitem"
                className="menu-drop__row cursor-target"
                data-cursor-label="SHOP"
                onClick={() => run(onShop)}
              >
                <PixelCoin size={13} />
                <span>SHOP</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-drop__row cursor-target"
                data-cursor-label="ADD SONGS"
                onClick={() => run(onAddFiles)}
              >
                <span className="menu-drop__icon">+</span>
                <span>ADD SONGS</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-drop__row cursor-target"
                data-cursor-label="CD ART"
                onClick={() => run(onCdFile)}
              >
                <span className="menu-drop__icon">◉</span>
                <span>CHANGE CD ART</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="menu-drop__row cursor-target"
                data-cursor-label="RATINGS"
                onClick={() => run(onToggle)}
              >
                <StarIcon filled size={11} />
                <span>RATINGS</span>
                <span className="menu-drop__meta">
                  {count ? `${avg} · ${count}` : 'NONE YET'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      {open && (
        <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Ratings Archive">
          <div className="drawer-slot" onClick={(e) => e.stopPropagation()}>
            <TiltedCard
              imageSrc={SUNSET}
              altText=""
              containerWidth="min(380px, 92vw)"
              containerHeight="min(540px, 84vh)"
              imageWidth="min(380px, 92vw)"
              imageHeight="min(540px, 84vh)"
              rotateAmplitude={5}
              glare={0.45}
              shadow={0.65}
              radius={0}
              className="card-ratings-drawer"
            >
              <div className="panel panel--drawer">
                <div className="panel-head panel-head--row">
                  <div>
                    <span className="panel-kicker">COMMUNITY LOG</span>
                    <h2 className="panel-title">RATINGS</h2>
                  </div>
                  <span className="chip chip--star">
                    <StarIcon filled size={11} /> {avg} ({count})
                  </span>
                </div>

                <ul className="ratings-list" aria-label="Submitted track ratings">
                  {count === 0 && (
                    <li className="loader-empty">
                      NO RATINGS YET — FINISH A TRACK TO SUBMIT YOUR RATING.
                    </li>
                  )}
                  {ratings.map((item) => (
                    <li key={item.id} className="rating-entry">
                      <div className="rating-entry-top">
                        <span className="rating-entry-track">{item.trackName}</span>
                        <span className="rating-entry-stars" aria-label={`${item.rating} out of 5 stars`}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <StarIcon key={n} filled={n <= item.rating} size={13} />
                          ))}
                        </span>
                      </div>
                      <div className="rating-entry-meta">
                        <span className="rating-entry-author">
                          BY {item.anonymous ? 'ANONYMOUS' : item.author}
                        </span>
                        <span className="rating-entry-date">{item.dateLabel}</span>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="drawer-foot">
                  {count > 0 && (
                    <button
                      type="button"
                      className="link-back cursor-target"
                      data-cursor-label="CLEAR"
                      onClick={onClear}
                    >
                      CLEAR LOG
                    </button>
                  )}
                  <SpecularButton
                    size="sm"
                    radius={0}
                    className="btn-pixel cursor-target"
                    data-cursor-label="CLOSE"
                    textColor="#eaffff"
                    lineColor="#7df3ff"
                    baseColor="#123037"
                    onClick={onClose}
                  >
                    CLOSE
                  </SpecularButton>
                </div>
              </div>
            </TiltedCard>
          </div>
        </div>
      )}
    </>
  );
}
