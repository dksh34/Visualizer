import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function ActionPanel({ onHome, onSelectNew, onRate, hasRated }) {
  return (
    <div className="action-slot">
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(260px, 34vw)"
        containerHeight="202px"
        imageWidth="min(260px, 34vw)"
        imageHeight="202px"
        rotateAmplitude={9}
        glare={0.55}
        shadow={0.6}
        radius={0}
        className="card-action"
      >
        <div className="panel panel--action">
          <div className="panel-head">
            <span className="panel-kicker">SESSION END</span>
            <h3 className="panel-sub">SELECT MODE</h3>
          </div>
          <div className="action-buttons">
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel btn-pixel--full cursor-target"
              data-cursor-label="RATE"
              textColor="#06131a"
              lineColor="#ffffff"
              baseColor="#2b1e08"
              tint="#ffd84d"
              tintOpacity={0.92}
              intensity={1.2}
              onClick={onRate}
            >
              {hasRated ? '★ RATE AGAIN' : '★ RATE THIS TRACK'}
            </SpecularButton>
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel btn-pixel--full cursor-target"
              data-cursor-label="HOME"
              textColor="#eaffff"
              lineColor="#7df3ff"
              baseColor="#123037"
              onClick={onHome}
            >
              ⌂ RETURN TO HOME
            </SpecularButton>
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel btn-pixel--full cursor-target"
              data-cursor-label="TRACKS"
              textColor="#f4ffe6"
              lineColor="#c6ff5e"
              baseColor="#1d2b10"
              onClick={onSelectNew}
            >
              ♫ SELECT NEW SONG
            </SpecularButton>
          </div>
        </div>
      </TiltedCard>
    </div>
  );
}
