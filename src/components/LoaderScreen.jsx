import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function LoaderScreen({ tracks, cdName, onAddFiles, onCdFile, onMount }) {
  const canMount = tracks.length > 0;

  return (
    <div className="loader-layer">
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(470px, 92vw)"
        containerHeight="min(540px, 84vh)"
        imageWidth="min(470px, 92vw)"
        imageHeight="min(540px, 84vh)"
        rotateAmplitude={9}
        glare={0.55}
        shadow={0.6}
        radius={0}
        parallax={1}
        className="card-loader"
      >
        <div className="panel panel--loader">
          <div className="panel-head">
            <span className="panel-kicker">SYSTEM BOOT</span>
            <h2 className="panel-title">DISC LOADER</h2>
          </div>

          <div className="loader-row">
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel cursor-target"
              data-cursor-label="AUDIO"
              textColor="#eaffff"
              lineColor="#7df3ff"
              baseColor="#123037"
              onClick={onAddFiles}
            >
              LOAD AUDIO
            </SpecularButton>
            <span className="chip">{tracks.length} FILE(S)</span>
          </div>

          <div className="loader-row">
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel cursor-target"
              data-cursor-label="CD ART"
              textColor="#f4ffe6"
              lineColor="#c6ff5e"
              baseColor="#1d2b10"
              onClick={onCdFile}
            >
              CD ART
            </SpecularButton>
            <span className="chip chip--muted">{cdName || 'DEFAULT DISC'}</span>
          </div>

          <ul className="loader-list" aria-label="Selected audio files">
            {tracks.length === 0 && <li className="loader-empty">NO DISCS MOUNTED</li>}
            {tracks.map((t, i) => (
              <li key={t.id} className="loader-item">
                {String(i + 1).padStart(2, '0')} // {t.name.toUpperCase().replace(/\s+/g, '_')}
              </li>
            ))}
          </ul>

          <div className="panel-foot">
            <SpecularButton
              size="md"
              radius={0}
              className="btn-pixel btn-pixel--wide cursor-target"
              data-cursor-label="MOUNT"
              disabled={!canMount}
              textColor="#06131a"
              lineColor="#ffffff"
              baseColor="#0b2b31"
              tint="#38f2ff"
              tintOpacity={0.92}
              intensity={1.15}
              onClick={onMount}
            >
              MOUNT DISCS
            </SpecularButton>
            {!canMount && <span className="hint blink">SELECT AT LEAST ONE AUDIO FILE</span>}
          </div>
        </div>
      </TiltedCard>
    </div>
  );
}
