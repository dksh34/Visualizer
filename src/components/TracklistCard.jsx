import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import { trackLabel } from '../utils/format';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function TracklistCard({ tracks, selected, onSelect, onAddFiles, onRemove, focused }) {
  const height = Math.min(360, 96 + Math.max(1, tracks.length) * 34);

  return (
    <div className={`tracklist-slot${focused ? ' is-focused' : ''}`}>
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(340px, 82vw)"
        containerHeight={`${height}px`}
        imageWidth="min(340px, 82vw)"
        imageHeight={`${height}px`}
        rotateAmplitude={8}
        glare={0.5}
        shadow={0.55}
        radius={0}
        className="card-tracklist"
      >
        <div className="panel panel--tracklist">
          <div className="panel-head panel-head--row">
            <span className="panel-kicker">DISC CHANGER</span>
            <div className="tracklist-head-right">
              <span className="chip">{String(tracks.length).padStart(2, '0')}</span>
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--mini cursor-target"
                data-cursor-label="ADD"
                textColor="#eaffff"
                lineColor="#7df3ff"
                baseColor="#123037"
                onClick={onAddFiles}
              >
                [+ADD]
              </SpecularButton>
            </div>
          </div>

          <ul className="track-list">
            {tracks.length === 0 && <li className="loader-empty">EMPTY TRAY</li>}
            {tracks.map((t, i) => (
              <li
                key={t.id}
                className={`track-row cursor-target${selected === i ? ' is-active' : ''}`}
                data-cursor-label="SELECT"
                onClick={() => onSelect(i)}
              >
                <span className="track-name">{trackLabel(i, t.name)}</span>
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
        </div>
      </TiltedCard>
    </div>
  );
}
