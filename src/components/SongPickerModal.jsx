import { useEffect } from 'react';
import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import { trackLabel } from '../utils/format';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

/**
 * Big centered popup used from the SESSION END screen to add songs or
 * pick a new track without leaving the visualizer.
 */
export default function SongPickerModal({ tracks, selected, onSelect, onAddFiles, onRemove, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop modal-backdrop--picker"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Select a new song"
    >
      <div className="modal-card-wrap" onClick={(e) => e.stopPropagation()}>
        <TiltedCard
          imageSrc={SUNSET}
          altText=""
          containerWidth="min(560px, 94vw)"
          containerHeight="min(540px, 82vh)"
          imageWidth="min(560px, 94vw)"
          imageHeight="min(540px, 82vh)"
          rotateAmplitude={5}
          glare={0.42}
          shadow={0.7}
          radius={0}
          className="card-picker"
        >
          <div className="panel panel--picker">
            <div className="panel-head panel-head--row">
              <div>
                <span className="panel-kicker">DISC CHANGER</span>
                <h2 className="panel-title">SELECT NEW SONG</h2>
              </div>
              <button
                type="button"
                className="icon-close cursor-target"
                data-cursor-label="CLOSE"
                onClick={onClose}
                aria-label="Close song selector"
              >
                ✕
              </button>
            </div>

            <ul className="track-list track-list--picker">
              {tracks.length === 0 && <li className="loader-empty">EMPTY TRAY — ADD A SONG BELOW</li>}
              {tracks.map((t, i) => (
                <li
                  key={t.id}
                  className={`track-row cursor-target${selected === i ? ' is-active' : ''}`}
                  data-cursor-label="PLAY"
                  onClick={() => onSelect?.(i)}
                >
                  <span className="track-name track-name--lg">{trackLabel(i, t.name)}</span>
                  <span className="track-row-right">
                    {selected === i && <span className="track-active-dot">▶</span>}
                    {t.locked ? (
                      <span className="track-lock" title="Default track cannot be removed">
                        DEF
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="track-remove cursor-target"
                        data-cursor-label="REMOVE"
                        aria-label={`Remove ${t.name}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemove?.(t.id);
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <div className="picker-foot">
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--full cursor-target"
                data-cursor-label="PLAY"
                textColor="#06131a"
                lineColor="#ffffff"
                baseColor="#1d2b10"
                tint="#c6ff5e"
                tintOpacity={0.92}
                intensity={1.2}
                disabled={tracks.length === 0}
                onClick={() => onSelect?.(selected)}
              >
                ▶ PLAY SELECTED
              </SpecularButton>
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--full cursor-target"
                data-cursor-label="ADD"
                textColor="#06131a"
                lineColor="#ffffff"
                baseColor="#0b2b31"
                tint="#38f2ff"
                tintOpacity={0.92}
                intensity={1.2}
                onClick={onAddFiles}
              >
                [+ ADD SONGS]
              </SpecularButton>
              <span className="hint">CLICK A TRACK TO PLAY IT</span>
            </div>
          </div>
        </TiltedCard>
      </div>
    </div>
  );
}
