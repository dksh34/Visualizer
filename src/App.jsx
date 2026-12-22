import { useCallback, useEffect, useRef, useState } from 'react';
import LoaderScreen from './components/LoaderScreen';
import TracklistCard from './components/TracklistCard';
import MediaBar from './components/MediaBar';
import ActionPanel from './components/ActionPanel';
import SpecularButton from './components/SpecularButton';
import { PixelVisualizer } from './engine/visualizer';
import {
  initAudio,
  getAnalyser,
  resumeAudio,
  playSeekStatic,
  stopSeekStatic,
  speakVocal,
  speakTTS,
  cancelVoice,
  cancelTTS,
} from './audio/audioEngine';
import { loadImage, stripWhiteBackground } from './utils/image';
import { pad2 } from './utils/format';

const PHASE = {
  IDLE: 'IDLE',
  HOME: 'HOME',
  INTRO: 'INTRO_STATIC',
  CONNECTED: 'CONNECTED',
  PLAY: 'PLAYING',
  OUTRO: 'OUTRO_STATIC',
  DISCONNECTED: 'DISCONNECTED',
  ENDED: 'ENDED',
};

const LIVE_PHASES = new Set([PHASE.INTRO, PHASE.CONNECTED, PHASE.PLAY, PHASE.OUTRO, PHASE.DISCONNECTED]);
const MEDIA_PHASES = new Set([PHASE.PLAY, PHASE.OUTRO, PHASE.DISCONNECTED, PHASE.ENDED]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function App() {
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const engineRef = useRef(null);
  const flashRef = useRef(null);
  const audioInputRef = useRef(null);
  const cdInputRef = useRef(null);
  const seqRef = useRef(0);
  const urlsRef = useRef([]);
  const customCdRef = useRef(false);

  const [phase, setPhase] = useState(PHASE.IDLE);
  const [tracks, setTracks] = useState([]);
  const [selected, setSelected] = useState(0);
  const [cdSource, setCdSource] = useState(null);
  const [cdName, setCdName] = useState('');
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const [listFocus, setListFocus] = useState(false);
  const [hud, setHud] = useState({ fps: 60, peak: 0 });

  const isLive = LIVE_PHASES.has(phase) && !paused;
  const mode = isLive ? 'live' : 'ambient';

  /* ------------------------------------------------------------ lifecycle */

  useEffect(() => {
    const engine = new PixelVisualizer(canvasRef.current);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadImage(`${import.meta.env.BASE_URL}cd.png`).then((img) => {
      if (!cancelled && img && !customCdRef.current) setCdSource(img);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    const id = setInterval(() => {
      const stats = engineRef.current?.stats();
      if (stats) setHud({ fps: stats.fps, peak: stats.peak });
    }, 320);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!MEDIA_PHASES.has(phase)) return undefined;
    const id = setInterval(() => {
      const a = audioRef.current;
      if (a) setTime({ current: a.currentTime, duration: Number.isFinite(a.duration) ? a.duration : 0 });
    }, 120);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (cdSource) engineRef.current?.setCdSource(cdSource);
  }, [cdSource]);

  /* -------------------------------------------------------------- helpers */

  const syncAnalyser = useCallback(() => {
    const analyser = getAnalyser();
    if (analyser) engineRef.current?.setAnalyser(analyser);
  }, []);

  const flash = useCallback((kind) => {
    const el = flashRef.current;
    if (!el) return;
    const duration = kind === 'bright' ? 720 : 460;
    el.style.transition = 'none';
    el.style.opacity = kind === 'bright' ? '1' : '0.6';
    void el.offsetWidth;
    el.style.transition = `opacity ${duration}ms steps(16, end)`;
    el.style.opacity = '0';
  }, []);

  const haltSequence = useCallback(() => {
    seqRef.current += 1;
    stopSeekStatic();
    cancelVoice();
    cancelTTS();
  }, []);

  /* -------------------------------------------------------------- actions */

  const addFiles = useCallback((fileList) => {
    const list = Array.from(fileList || []);
    const audioFiles = list.filter(
      (f) => f.type.startsWith('audio/') || /\.(wav|mp3|flac|ogg|m4a|aac|opus|webm|aiff)$/i.test(f.name)
    );
    if (!audioFiles.length) return;
    const created = audioFiles.map((f, i) => ({
      id: `${Date.now()}-${i}-${f.name}`,
      name: f.name.replace(/\.[^.]+$/, ''),
      url: URL.createObjectURL(f),
    }));
    created.forEach((c) => urlsRef.current.push(c.url));
    setTracks((prev) => [...prev, ...created]);
  }, []);

  const handleCdFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cleaned = stripWhiteBackground(img);
      URL.revokeObjectURL(url);
      if (cleaned) {
        customCdRef.current = true;
        setCdSource(cleaned);
        setCdName(file.name);
      }
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  };

  const mountDiscs = () => {
    initAudio(audioRef.current);
    resumeAudio();
    syncAnalyser();
    setPhase(PHASE.HOME);
  };

  /** IDLE -> INTRO_STATIC -> CONNECTED -> PLAYING */
  const startDisc = async () => {
    const track = tracks[selected];
    if (!track) return;
    initAudio(audioRef.current);
    resumeAudio();
    syncAnalyser();
    haltSequence();

    const id = ++seqRef.current;
    const alive = () => seqRef.current === id;
    const audio = audioRef.current;

    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      /* not seekable yet */
    }
    setTime({ current: 0, duration: 0 });
    setPaused(false);
    setPhase(PHASE.INTRO);
    flash('bright');
    playSeekStatic(3.6, 0.3);

    await sleep(3600);
    if (!alive()) return;

    flash('soft');
    const voiceDuration = speakVocal('connected');
    speakTTS('Connected');
    setPhase(PHASE.CONNECTED);
    await sleep(Math.max(950, voiceDuration * 1000 + 140));
    if (!alive()) return;

    try {
      await audio.play();
    } catch {
      /* autoplay blocked */
    }
    if (!alive()) {
      try {
        audio.pause();
      } catch {
        /* noop */
      }
      return;
    }
    setPaused(false);
    setPhase(PHASE.PLAY);
  };

  /** natural end -> OUTRO_STATIC -> DISCONNECTED -> ENDED */
  const handleEnded = async () => {
    haltSequence();
    const id = ++seqRef.current;
    const alive = () => seqRef.current === id;

    setPaused(false);
    setTime((t) => ({ ...t, current: t.duration }));
    setPhase(PHASE.OUTRO);
    playSeekStatic(3.2, 0.26);

    await sleep(3200);
    if (!alive()) return;

    setPhase(PHASE.DISCONNECTED);
    const voiceDuration = speakVocal('disconnected');
    await sleep(Math.max(1150, voiceDuration * 1000 + 160));
    if (!alive()) return;

    setPhase(PHASE.ENDED);
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      resumeAudio();
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    try {
      audio.currentTime = Math.max(0, seconds);
    } catch {
      /* noop */
    }
    setTime((t) => ({ ...t, current: Math.max(0, seconds) }));
  }, []);

  const nudge = useCallback((delta) => {
    const audio = audioRef.current;
    if (!audio) return;
    seekTo((audio.currentTime || 0) + delta);
  }, [seekTo]);

  const replay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    haltSequence();
    try {
      audio.currentTime = 0;
    } catch {
      /* noop */
    }
    setTime((t) => ({ current: 0, duration: t.duration }));
    setPaused(false);
    setPhase(PHASE.PLAY);
    resumeAudio();
    audio.play().catch(() => {});
  };

  const goHome = useCallback(
    (focusList = false) => {
      haltSequence();
      const audio = audioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          /* noop */
        }
      }
      setTime({ current: 0, duration: 0 });
      setPaused(false);
      setPhase(PHASE.HOME);
      if (focusList) {
        setListFocus(true);
        setTimeout(() => setListFocus(false), 1600);
      }
    },
    [haltSequence]
  );

  /* --------------------------------------------------------------- render */

  const showChrome = phase === PHASE.IDLE || phase === PHASE.HOME || phase === PHASE.ENDED;
  const track = tracks[selected] || null;
  const statusLabel =
    phase === PHASE.ENDED
      ? 'DISCONNECTED'
      : phase === PHASE.OUTRO || phase === PHASE.DISCONNECTED
        ? 'LINK DROPPING'
        : paused
          ? 'PAUSED'
          : 'NOW PLAYING';

  return (
    <div className="stage" data-phase={phase}>
      <canvas ref={canvasRef} className="viz-canvas" />
      <div className="scanlines" aria-hidden="true" />

      <div className="ui">
        {showChrome && (
          <header className="chrome-top">
            <h1 className="heading">THE VISUALIZER</h1>
            <div className="hud">
              <span>■ SYS:ONLINE</span>
              <span>ST:{phase}</span>
              <span>FPS:{pad2(Math.min(99, hud.fps))}</span>
              <span>BARS:64</span>
              <span>DISCS:{pad2(tracks.length)}</span>
              <span>PEAK:{String(Math.round(hud.peak * 99)).padStart(2, '0')}</span>
            </div>
          </header>
        )}

        {phase === PHASE.IDLE && (
          <LoaderScreen
            tracks={tracks}
            cdName={cdName}
            onAddFiles={() => audioInputRef.current?.click()}
            onCdFile={() => cdInputRef.current?.click()}
            onMount={mountDiscs}
          />
        )}

        {phase === PHASE.HOME && (
          <TracklistCard
            tracks={tracks}
            selected={selected}
            onSelect={setSelected}
            onAddFiles={() => audioInputRef.current?.click()}
            focused={listFocus}
          />
        )}

        <div className="bottom-dock">
          {phase === PHASE.HOME && (
            <SpecularButton
              size="md"
              radius={0}
              className="btn-pixel btn-pixel--start"
              textColor="#06131a"
              lineColor="#ffffff"
              baseColor="#0b2b31"
              tint="#38f2ff"
              tintOpacity={0.92}
              intensity={1.25}
              disabled={tracks.length === 0}
              onClick={startDisc}
            >
              ▶ START DISC
            </SpecularButton>
          )}

          {MEDIA_PHASES.has(phase) && (
            <MediaBar
              track={track}
              index={selected}
              current={time.current}
              duration={time.duration}
              paused={paused}
              replayMode={phase === PHASE.ENDED}
              statusLabel={statusLabel}
              onToggle={togglePlay}
              onReplay={replay}
              onSeek={seekTo}
              onNudge={nudge}
            />
          )}

          {phase === PHASE.ENDED && (
            <ActionPanel onHome={() => goHome(false)} onSelectNew={() => goHome(true)} />
          )}
        </div>
      </div>

      <div className="vignette" aria-hidden="true" />
      <div className="flash" ref={flashRef} aria-hidden="true" />

      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.wav,.mp3,.flac,.ogg,.m4a,.aac,.opus"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input ref={cdInputRef} type="file" accept="image/png,image/*" hidden onChange={handleCdFile} />

      <audio
        ref={audioRef}
        src={track?.url}
        preload="auto"
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onEnded={handleEnded}
        onLoadedMetadata={(e) =>
          setTime((t) => ({ ...t, duration: Number.isFinite(e.target.duration) ? e.target.duration : 0 }))
        }
      />
    </div>
  );
}
