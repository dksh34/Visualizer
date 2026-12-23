import { useState } from 'react';
import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import StarIcon from './StarIcon';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function RatingModal({ trackName, onSubmit, onClose }) {
  const [step, setStep] = useState('stars'); // 'stars' | 'identity'
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [mode, setMode] = useState('anonymous'); // 'anonymous' | 'named'
  const [name, setName] = useState('');

  const activeStars = hovered || rating;

  const handleSelectStar = (value) => {
    setRating(value);
    setStep('identity');
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (!rating) return;
    const cleanName = name.trim();
    const isAnon = mode === 'anonymous' || !cleanName;
    onSubmit({
      trackName: trackName || 'UNTITLED DISC',
      rating,
      author: isAnon ? 'ANONYMOUS' : cleanName.toUpperCase(),
      anonymous: isAnon,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Rate this track">
      <div className="modal-card-wrap" onClick={(e) => e.stopPropagation()}>
        <TiltedCard
          imageSrc={SUNSET}
          altText=""
          containerWidth="min(440px, 92vw)"
          containerHeight={step === 'stars' ? '290px' : '370px'}
          imageWidth="min(440px, 92vw)"
          imageHeight={step === 'stars' ? '290px' : '370px'}
          rotateAmplitude={7}
          glare={0.5}
          shadow={0.65}
          radius={0}
          className="card-rating"
        >
          <div className="panel panel--rating">
            <div className="panel-head panel-head--row">
              <div>
                <span className="panel-kicker">
                  {step === 'stars' ? 'TRACK FEEDBACK' : 'SIGN YOUR RATING'}
                </span>
                <h2 className="panel-title">
                  {step === 'stars' ? (
                    'RATE THIS TRACK'
                  ) : (
                    <span className="star-summary" aria-label={`${rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <StarIcon key={n} filled={n <= rating} size={18} />
                      ))}
                    </span>
                  )}
                </h2>
              </div>
              <button
                type="button"
                className="icon-close cursor-target"
                data-cursor-label="CLOSE"
                onClick={onClose}
                aria-label="Close rating popup"
              >
                ✕
              </button>
            </div>

            <p className="rating-track-label">{(trackName || 'UNTITLED DISC').toUpperCase()}</p>

            {step === 'stars' ? (
              <div className="rating-stars-stage">
                <div className="star-row" onMouseLeave={() => setHovered(0)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`star-btn cursor-target${n <= activeStars ? ' is-lit' : ''}`}
                      data-cursor-label={`${n} STAR${n > 1 ? 'S' : ''}`}
                      onMouseEnter={() => setHovered(n)}
                      onClick={() => handleSelectStar(n)}
                      aria-label={`Rate ${n} out of 5 stars`}
                    >
                      <StarIcon filled={n <= activeStars} size={28} />
                    </button>
                  ))}
                </div>
                <span className="hint">CLICK A STAR TO CONTINUE</span>
              </div>
            ) : (
              <form className="rating-identity-form" onSubmit={handleSubmit}>
                <div className="identity-toggle">
                  <button
                    type="button"
                    className={`mode-pill cursor-target${mode === 'anonymous' ? ' is-active' : ''}`}
                    data-cursor-label="ANON"
                    onClick={() => setMode('anonymous')}
                  >
                    STAY ANONYMOUS
                  </button>
                  <button
                    type="button"
                    className={`mode-pill cursor-target${mode === 'named' ? ' is-active' : ''}`}
                    data-cursor-label="NAME"
                    onClick={() => setMode('named')}
                  >
                    WRITE NAME
                  </button>
                </div>

                {mode === 'named' ? (
                  <input
                    className="pixel-input cursor-target"
                    data-cursor-label="TYPE"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="ENTER YOUR NAME..."
                    maxLength={24}
                    autoFocus
                  />
                ) : (
                  <div className="anon-note">POSTED AS // ANONYMOUS</div>
                )}

                <div className="rating-actions">
                  <button
                    type="button"
                    className="link-back cursor-target"
                    data-cursor-label="BACK"
                    onClick={() => setStep('stars')}
                  >
                    ← CHANGE STARS
                  </button>
                  <SpecularButton
                    type="submit"
                    size="sm"
                    radius={0}
                    className="btn-pixel cursor-target"
                    data-cursor-label="SUBMIT"
                    textColor="#06131a"
                    lineColor="#ffffff"
                    baseColor="#0b2b31"
                    tint="#38f2ff"
                    tintOpacity={0.92}
                    intensity={1.15}
                  >
                    SUBMIT RATING
                  </SpecularButton>
                </div>
              </form>
            )}
          </div>
        </TiltedCard>
      </div>
    </div>
  );
}
