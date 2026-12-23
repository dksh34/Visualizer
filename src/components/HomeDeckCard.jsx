import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import { trackLabel } from '../utils/format';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function HomeDeckCard({
  track,
  selected,
  totalTracks,
  cdName,
  ratingsCount,
  onCdFile,
  onAddFiles,
  onOpenRatings,
}) {
  return (
    <div className="home-deck-slot">
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(290px, 80vw)"
        containerHeight="258px"
        imageWidth="min(290px, 80vw)"
        imageHeight="258px"
        rotateAmplitude={8}
        glare={0.5}
        shadow={0.55}
        radius={0}
        className="card-home-deck"
      >
        <div className="panel panel--deck">
          <div className="panel-head panel-head--row">
            <span className="panel-kicker">HOME DECK</span>
            <span className="chip">
              {String(Math.min(selected + 1, Math.max(1, totalTracks))).padStart(2, '0')}/
              {String(totalTracks).padStart(2, '0')}
            </span>
          </div>

          <div className="deck-meta">
            <div className="deck-row">
              <span className="deck-label">ACTIVE</span>
              <span className="deck-val">{track ? trackLabel(selected, track.name) : 'NO DISC'}</span>
            </div>
            <div className="deck-row">
              <span className="deck-label">DISC ART</span>
              <span className="deck-val">{(cdName || 'DEFAULT DISC').toUpperCase()}</span>
            </div>
            <div className="deck-row">
              <span className="deck-label">RATINGS</span>
              <span className="deck-val">{ratingsCount} LOGGED</span>
            </div>
          </div>

          <div className="deck-actions">
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel btn-pixel--full cursor-target"
              data-cursor-label="CD ART"
              textColor="#f4ffe6"
              lineColor="#c6ff5e"
              baseColor="#1d2b10"
              onClick={onCdFile}
            >
              CHANGE CD ART
            </SpecularButton>
            <div className="deck-actions-row">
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
                + AUDIO
              </SpecularButton>
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--mini cursor-target"
                data-cursor-label="LOG"
                textColor="#ffe8ff"
                lineColor="#ff5cf2"
                baseColor="#2b102d"
                onClick={onOpenRatings}
              >
                ★ RATINGS
              </SpecularButton>
            </div>
          </div>
        </div>
      </TiltedCard>
    </div>
  );
}
