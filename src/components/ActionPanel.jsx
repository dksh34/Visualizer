import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function ActionPanel({ onHome, onSelectNew }) {
  return (
    <div className="action-slot">
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(250px, 32vw)"
        containerHeight="158px"
        imageWidth="min(250px, 32vw)"
        imageHeight="158px"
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
              className="btn-pixel btn-pixel--full"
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
              className="btn-pixel btn-pixel--full"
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
