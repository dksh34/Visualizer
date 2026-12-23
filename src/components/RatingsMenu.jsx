import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import StarIcon from './StarIcon';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function RatingsMenu({ open, ratings, onToggle, onClose, onClear }) {
  const count = ratings.length;
  const avg = count
    ? (ratings.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / count).toFixed(1)
    : '0.0';

  return (
    <>
      <div className="hamburger-slot">
        <SpecularButton
          size="sm"
          radius={0}
          className="btn-pixel btn-pixel--menu cursor-target"
          data-cursor-label={open ? 'CLOSE' : 'RATINGS'}
          textColor="#eaffff"
          lineColor="#7df3ff"
          baseColor="#0f3d4a"
          tint="#0e3140"
          tintOpacity={0.96}
          intensity={1.25}
          idleIntensity={0.65}
          onClick={onToggle}
          aria-label="Toggle ratings menu"
        >
          {open ? '✕' : '☰'}
          {count > 0 && <span className="menu-badge">{count}</span>}
        </SpecularButton>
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
