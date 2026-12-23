import { useRef, useState } from 'react';
import TiltedCard from './TiltedCard';
import SpecularButton from './SpecularButton';
import { formatTime, trackLabel } from '../utils/format';

const SUNSET =
  'https://images.unsplash.com/photo-1778849097774-0ab2a873a858?w=900&q=80&auto=format&fit=crop';

export default function MediaBar({
  track,
  index,
  current,
  duration,
  paused,
  replayMode,
  statusLabel,
  onToggle,
  onReplay,
  onSeek,
  onNudge,
}) {
  const dragging = useRef(false);
  const [preview, setPreview] = useState(null);
  const shown = preview ?? current;
  const pct = duration > 0 ? Math.min(100, (shown / duration) * 100) : 0;
  const title = track ? trackLabel(index, track.name) : 'NO DISC';

  const commitSeek = (value) => {
    if (duration > 0) onSeek(Math.max(0, Math.min(duration, Number(value))));
  };

  return (
    <div className="media-slot">
      <TiltedCard
        imageSrc={SUNSET}
        altText=""
        containerWidth="min(640px, 60vw)"
        containerHeight="136px"
        imageWidth="min(640px, 60vw)"
        imageHeight="136px"
        rotateAmplitude={5}
        glare={0.45}
        shadow={0.55}
        radius={0}
        parallax={0.6}
        className="card-media"
      >
        <div className="panel panel--media">
          <div className="mb-top">
            <span className="mb-badge">{statusLabel}</span>
            <span className="mb-title">{title}</span>
          </div>

          <div className="mb-scrub">
            <span className="mb-time">{formatTime(shown)}</span>
            <input
              className="seek cursor-target"
              data-cursor-label="SEEK"
              type="range"
              min={0}
              max={duration > 0 ? duration : 1}
              step={0.01}
              value={duration > 0 ? Math.min(shown, duration) : 0}
              aria-label="Seek bar"
              onChange={(e) => {
                const value = Number(e.target.value);
                setPreview(value);
                if (!dragging.current) {
                  commitSeek(value);
                  setPreview(null);
                }
              }}
              onPointerDown={() => {
                dragging.current = true;
              }}
              onPointerUp={() => {
                dragging.current = false;
                if (preview !== null) commitSeek(preview);
                setPreview(null);
              }}
              onPointerCancel={() => {
                dragging.current = false;
                setPreview(null);
              }}
              onKeyUp={(e) => {
                if (!dragging.current) commitSeek(e.target.value);
              }}
              style={{ '--seek-pct': `${pct}%` }}
            />
            <span className="mb-time">{formatTime(duration)}</span>
          </div>

          <div className="mb-controls">
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel cursor-target"
              data-cursor-label="-10S"
              textColor="#eaffff"
              lineColor="#7df3ff"
              baseColor="#123037"
              onClick={() => onNudge(-10)}
            >
              « -10S
            </SpecularButton>

            {replayMode ? (
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--primary cursor-target"
                data-cursor-label="REPLAY"
                textColor="#06131a"
                lineColor="#ffffff"
                baseColor="#0b2b31"
                tint="#38f2ff"
                tintOpacity={0.92}
                intensity={1.2}
                onClick={onReplay}
              >
                ↺ REPLAY
              </SpecularButton>
            ) : (
              <SpecularButton
                size="sm"
                radius={0}
                className="btn-pixel btn-pixel--primary cursor-target"
                data-cursor-label={paused ? 'PLAY' : 'PAUSE'}
                textColor="#06131a"
                lineColor="#ffffff"
                baseColor="#2a3a0b"
                tint={paused ? '#c6ff5e' : '#ff5cf2'}
                tintOpacity={0.92}
                intensity={1.2}
                onClick={onToggle}
              >
                {paused ? '▶ PLAY' : '❚❚ PAUSE'}
              </SpecularButton>
            )}

            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel cursor-target"
              data-cursor-label="+10S"
              textColor="#eaffff"
              lineColor="#7df3ff"
              baseColor="#123037"
              onClick={() => onNudge(10)}
            >
              +10S »
            </SpecularButton>
          </div>
        </div>
      </TiltedCard>
    </div>
  );
}
