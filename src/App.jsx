import { useCallback, useEffect, useRef, useState } from 'react';
import LoaderScreen from './components/LoaderScreen';
import TracklistCard from './components/TracklistCard';
import HomeDeckCard from './components/HomeDeckCard';
import MediaBar from './components/MediaBar';
import ActionPanel from './components/ActionPanel';
import RatingModal from './components/RatingModal';
import RatingsMenu from './components/RatingsMenu';
import PixelCoin from './components/PixelCoin';
import SongPickerModal from './components/SongPickerModal';
import MarketModal from './components/MarketModal';
import SpecularButton from './components/SpecularButton';
import Topography from './components/Topography';
import ParticleRays from './components/ParticleRays';
import SlicedWaves from './components/SlicedWaves';
import SignalOrb from './components/SignalOrb';
import ReactiveBackdrop from './components/backdrops/ReactiveBackdrop';
import TargetCursor from './components/TargetCursor';
import { PixelVisualizer } from './engine/visualizer';
import { cdArtCanvas } from './engine/cdArt';
import { initAudio, getAnalyser, resumeAudio } from './audio/audioEngine';
import { loadImage, stripWhiteBackground } from './utils/image';
import {
  DEFAULT_BG_THEME,
  DEFAULT_EQUIPPED,
  INFINITE_COINS,
  MIN_PLAY_SECONDS,
  REWARD_PER_SONG,
  itemById,
} from './market/catalog';
import {
  allTracks,
  deleteTrack,
  loadCosmetics,
  loadSelectedId,
  loadTrackMeta,
  loadWallet,
  putTrack,
  saveCosmetics,
  saveSelectedId,
  saveTrackMeta,
  saveWallet,
} from './store/persistence';

const PHASE = {
  IDLE: 'IDLE',
  HOME: 'HOME',
  PLAY: 'PLAYING',
  ENDED: 'ENDED',
};

const MEDIA_PHASES = new Set([PHASE.PLAY, PHASE.ENDED]);
const VIZ_PHASES = new Set([PHASE.PLAY, PHASE.ENDED]);
const RATINGS_KEY = 'the-visualizer:ratings:v1';

const DEFAULT_TRACK = {
  id: 'default-beat',
  name: 'DEFAULT BEAT',
  url: `${import.meta.env.BASE_URL}Default-beat.mp3`,
  locked: true,
};

function loadSavedRatings() {
  try {
    const raw = window.localStorage.getItem(RATINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const canvasRef = useRef(null);
  const cdCanvasRef = useRef(null);
  const audioRef = useRef(null);
  const engineRef = useRef(null);
  const flashRef = useRef(null);
  const audioInputRef = useRef(null);
  const cdInputRef = useRef(null);
  const seqRef = useRef(0);
  const urlsRef = useRef([]);
  const customCdRef = useRef(false);

  const [phase, setPhase] = useState(PHASE.HOME);
  const [tracks, setTracks] = useState([DEFAULT_TRACK]);
  const [selected, setSelected] = useState(0);
  const [cdSource, setCdSource] = useState(null);
  const [cdName, setCdName] = useState('');
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const [listFocus, setListFocus] = useState(false);
  const [audioMetrics, setAudioMetrics] = useState({
    level: 0.06,
    bass: 0,
    beat: 0,
    snare: 0,
    high: 0,
    melody: 0,
    micro: 0,
    flux: 0,
    beatCount: 0,
    energy: 0.4,
    bpm: 0,
  });
  const [ratings, setRatings] = useState(loadSavedRatings);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [marketOpen, setMarketOpen] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [hasRatedRun, setHasRatedRun] = useState(false);

  /* per-user persistence: wallet, owned/equipped cosmetics, song library */
  const [wallet, setWallet] = useState(loadWallet);
  const [cosmetics, setCosmetics] = useState(loadCosmetics);
  const [toast, setToast] = useState(null);
  const [pendingSelectId, setPendingSelectId] = useState(null);
  const [libraryReady, setLibraryReady] = useState(false);
  const toastTimer = useRef(0);
  const playAccRef = useRef(0); // seconds of the current track actually listened to
  const playPosRef = useRef(0);
  const playAwardedRef = useRef(false); // once per play session of a track

  const isLive = phase === PHASE.PLAY && !paused;
  const mode = isLive ? 'live' : 'ambient';

  /* ------------------------------------------------------------ lifecycle */

  useEffect(() => {
    const engine = new PixelVisualizer(canvasRef.current, cdCanvasRef.current);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  /* NOTE: the disc image is owned by the "equipped CD art" effect below,
     which loads cd.png whenever the factory disc is the equipped one. */

  useEffect(() => () => urlsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  /* --------------------------------------------------------- persistence */

  useEffect(() => {
    saveWallet(wallet);
  }, [wallet]);

  useEffect(() => {
    saveCosmetics(cosmetics);
  }, [cosmetics]);

  /* the library must be restored before we start writing back to storage,
     otherwise the first save would wipe the saved song list / selection */
  useEffect(() => {
    if (!libraryReady) return;
    saveTrackMeta(tracks.filter((t) => !t.locked));
  }, [tracks, libraryReady]);

  useEffect(() => {
    if (!libraryReady) return;
    const t = tracks[selected];
    if (t) saveSelectedId(t.id);
  }, [tracks, selected, libraryReady]);

  /* restore the user's library (and their last pick) after a reload */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const meta = loadTrackMeta();
        const savedId = loadSelectedId();
        const rows = await allTracks();
        if (cancelled || !meta.length) return;
        const byId = new Map(rows.map((r) => [r.id, r]));
        const restored = [];
        meta.forEach((m) => {
          const row = byId.get(m.id);
          if (!row) return;
          const url = URL.createObjectURL(row.blob);
          urlsRef.current.push(url);
          restored.push({ id: m.id, name: m.name, url, locked: false });
        });
        if (restored.length) {
          setTracks((prev) => {
            const have = new Set(prev.map((t) => t.id));
            const fresh = restored.filter((t) => !have.has(t.id));
            return fresh.length ? [...prev, ...fresh] : prev;
          });
          if (savedId) setPendingSelectId(savedId);
        }
      } catch {
        /* storage unavailable — session-only library */
      } finally {
        if (!cancelled) setLibraryReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* resolve the restored selection once the library is back in state */
  useEffect(() => {
    if (!pendingSelectId) return;
    const i = tracks.findIndex((t) => t.id === pendingSelectId);
    if (i >= 0) {
      setSelected(i);
      setPendingSelectId(null);
    }
  }, [pendingSelectId, tracks]);

  /* applied marketplace cosmetics */
  useEffect(() => {
    const viz = itemById(cosmetics.equipped.viz);
    if (viz) engineRef.current?.setVisualStyle(viz.style, viz.palette);
  }, [cosmetics.equipped.viz]);

  useEffect(() => {
    if (customCdRef.current) return undefined; // an uploaded disc wins until re-equipped
    const art = itemById(cosmetics.equipped.cd);
    if (art && art.scheme) {
      setCdSource(cdArtCanvas(art.scheme, 128));
      setCdName(art.name);
      return undefined;
    }
    let cancelled = false;
    loadImage(`${import.meta.env.BASE_URL}cd.png`).then((img) => {
      if (!cancelled && img && !customCdRef.current && !itemById(cosmetics.equipped.cd)?.scheme) setCdSource(img);
    });
    return () => {
      cancelled = true;
    };
  }, [cosmetics.equipped.cd]);

  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    const intervalMs = isLive ? 18 : 33;
    const id = setInterval(() => {
      const s = engineRef.current?.stats();
      if (!s) return;
      setAudioMetrics((prev) => {
        if (
          prev.beatCount === s.beatCount &&
          Math.abs(prev.level - s.level) < 0.004 &&
          Math.abs(prev.beat - s.beat) < 0.004 &&
          Math.abs(prev.snare - s.snare) < 0.004 &&
          Math.abs(prev.melody - s.melody) < 0.004 &&
          Math.abs(prev.micro - s.micro) < 0.004 &&
          Math.abs(prev.energy - s.energy) < 0.01 &&
          prev.bpm === s.bpm
        ) {
          return prev;
        }
        return {
          level: s.level,
          bass: s.bass,
          beat: s.beat,
          snare: s.snare,
          high: s.high,
          melody: s.melody,
          micro: s.micro,
          flux: s.flux,
          beatCount: s.beatCount,
          energy: s.energy,
          bpm: s.bpm,
        };
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [isLive]);

  const showToast = useCallback((text) => {
    setToast({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  /** Bank credit for a song the user actually listened to (once per play). */
  const awardPlay = useCallback(() => {
    if (playAwardedRef.current) return;
    playAwardedRef.current = true;
    playAccRef.current = 0;
    setWallet((w) => ({ ...w, credits: w.credits + REWARD_PER_SONG, songsPlayed: w.songsPlayed + 1 }));
    showToast(`+${REWARD_PER_SONG} ✦ SONG PLAYED`);
  }, [showToast]);

  /** Switching away mid-song still counts if they gave it a fair listen. */
  const maybeAwardSkip = useCallback(() => {
    if (!playAwardedRef.current && playAccRef.current >= MIN_PLAY_SECONDS) awardPlay();
    playAccRef.current = 0;
  }, [awardPlay]);

  useEffect(() => {
    if (!MEDIA_PHASES.has(phase)) return undefined;
    const id = setInterval(() => {
      const a = audioRef.current;
      if (!a) return;
      setTime({ current: a.currentTime, duration: Number.isFinite(a.duration) ? a.duration : 0 });
      // bank "listened seconds" so we can credit songs the user actually played
      if (!a.paused && Number.isFinite(a.currentTime)) {
        const prev = playPosRef.current;
        if (a.currentTime >= prev) {
          playAccRef.current += Math.min(0.6, a.currentTime - prev);
          if (!playAwardedRef.current && playAccRef.current >= MIN_PLAY_SECONDS) {
            awardPlay();
          }
        }
        playPosRef.current = a.currentTime;
      }
    }, 120);
    return () => clearInterval(id);
  }, [phase, awardPlay]);

  useEffect(() => {
    if (cdSource) engineRef.current?.setCdSource(cdSource);
  }, [cdSource]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RATINGS_KEY, JSON.stringify(ratings));
    } catch {
      /* storage unavailable */
    }
  }, [ratings]);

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
  }, []);

  /* ---------------------------------------------------------- marketplace */

  const equippedBg = itemById(cosmetics.equipped.bg);
  const equippedBlob = itemById(cosmetics.equipped.blob);
  const bgTheme = equippedBg?.theme || DEFAULT_BG_THEME;
  const showComponentBackdrop = Boolean(equippedBg?.component);

  const handleBuy = (item) => {
    if (cosmetics.owned.includes(item.id)) return;
    if (!INFINITE_COINS && wallet.credits < item.cost) {
      showToast('NOT ENOUGH ✦ — PLAY MORE SONGS');
      return;
    }
    if (!INFINITE_COINS) {
      setWallet((w) => ({ ...w, credits: Math.max(0, w.credits - item.cost) }));
    }
    setCosmetics((c) => ({
      ...c,
      owned: c.owned.includes(item.id) ? c.owned : [...c.owned, item.id],
      equipped: { ...c.equipped, [item.type]: item.id },
    }));
    showToast(`UNLOCKED ${item.name}`);
  };

  const handleEquip = (item) => {
    if (!cosmetics.owned.includes(item.id)) return;
    setCosmetics((c) => ({ ...c, equipped: { ...c.equipped, [item.type]: item.id } }));
    showToast(`${item.name} EQUIPPED`);
  };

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
      locked: false,
    }));
    created.forEach((c, i) => {
      urlsRef.current.push(c.url);
      // bank the actual file so the song survives reloads
      putTrack(c.id, c.name, audioFiles[i]);
    });
    setTracks((prev) => [...prev, ...created]);
    // the song you just added becomes the active selection
    setPendingSelectId(created[0].id);
  }, []);

  const removeTrack = useCallback((id) => {
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      if (idx === -1 || prev[idx].locked) return prev;
      const removed = prev[idx];
      if (removed.url?.startsWith('blob:')) {
        URL.revokeObjectURL(removed.url);
        urlsRef.current = urlsRef.current.filter((u) => u !== removed.url);
      }
      deleteTrack(id);
      const next = prev.filter((t) => t.id !== id);
      setSelected((cur) => {
        if (cur === idx) return 0;
        if (cur > idx) return cur - 1;
        return Math.min(cur, Math.max(0, next.length - 1));
      });
      return next;
    });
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

  /** HOME -> PLAYING directly (no static noise, no connected/disconnected voice) */
  const startTrack = async (index) => {
    const track = tracks[index];
    if (!track) return;
    initAudio(audioRef.current);
    resumeAudio();
    syncAnalyser();
    haltSequence();
    setRatingOpen(false);
    setMenuOpen(false);
    setPickerOpen(false);
    setHasRatedRun(false);
    setSelected(index);

    const id = ++seqRef.current;
    const alive = () => seqRef.current === id;
    const audio = audioRef.current;

    maybeAwardSkip();
    playAccRef.current = 0;
    playPosRef.current = 0;
    playAwardedRef.current = false;

    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      /* not seekable yet */
    }
    setTime({ current: 0, duration: 0 });
    setPaused(false);
    setPhase(PHASE.PLAY);
    engineRef.current?.resetAnalysis();
    flash('soft');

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
    }
  };

  const startDisc = () => startTrack(selected);

  /** natural end -> ENDED directly; award coins if not already credited during playback */
  const handleEnded = () => {
    haltSequence();
    const audio = audioRef.current;
    const dur = audio && Number.isFinite(audio.duration) ? audio.duration : 0;
    const minNeeded = dur > 0 ? Math.min(MIN_PLAY_SECONDS, Math.max(1, dur * 0.6)) : MIN_PLAY_SECONDS;
    if (!playAwardedRef.current && playAccRef.current >= minNeeded) {
      awardPlay();
    }
    setPaused(false);
    setTime((t) => ({ ...t, current: t.duration }));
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
    const clamped = Math.max(0, seconds);
    try {
      audio.currentTime = clamped;
    } catch {
      /* noop */
    }
    playPosRef.current = clamped;
    setTime((t) => ({ ...t, current: clamped }));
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
    maybeAwardSkip();
    playAccRef.current = 0;
    playPosRef.current = 0;
    playAwardedRef.current = false;
    setRatingOpen(false);
    setHasRatedRun(false);
    try {
      audio.currentTime = 0;
    } catch {
      /* noop */
    }
    setTime((t) => ({ current: 0, duration: t.duration }));
    setPaused(false);
    setPhase(PHASE.PLAY);
    engineRef.current?.resetAnalysis();
    resumeAudio();
    audio.play().catch(() => {});
  };

  const goHome = useCallback(
    (focusList = false) => {
      haltSequence();
      maybeAwardSkip();
      playAccRef.current = 0;
      playPosRef.current = 0;
      playAwardedRef.current = false;
      setRatingOpen(false);
      setPickerOpen(false);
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
    [haltSequence, maybeAwardSkip]
  );

  const handleRatingSubmit = ({ trackName, rating, author, anonymous }) => {
    const now = new Date();
    const dateLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      trackName: trackName.toUpperCase(),
      rating,
      author,
      anonymous,
      dateLabel,
    };
    setRatings((prev) => [entry, ...prev]);
    setHasRatedRun(true);
    setRatingOpen(false);
    setMenuOpen(true);
  };

  /* --------------------------------------------------------------- render */

  const showChrome = phase === PHASE.IDLE || phase === PHASE.HOME || phase === PHASE.ENDED;
  const track = tracks[selected] || null;
  const statusLabel = phase === PHASE.ENDED ? 'FINISHED' : paused ? 'PAUSED' : 'NOW PLAYING';

  const showTopography = VIZ_PHASES.has(phase);

  // 0 = slow/melodic track, 1 = high-beat track. Everything that has a
  // "tempo" (backdrops, blob, hue drift, rays) scales off this one value.
  const energy = Math.min(1, Math.max(0, audioMetrics.energy ?? 0.4));

  const topoElevation =
    0.32 + audioMetrics.melody * 0.55 + audioMetrics.micro * 0.45 + audioMetrics.beat * 1.85 + audioMetrics.snare * 0.5;
  const topoGlow = 0.25 + audioMetrics.melody * 0.5 + audioMetrics.high * 0.65 + audioMetrics.beat * 1.55;
  const topoBrightness = 0.55 + audioMetrics.melody * 0.35 + audioMetrics.micro * 0.3 + audioMetrics.beat * 1.15;
  const topoLineWidth = 0.9 + audioMetrics.melody * 0.35 + audioMetrics.beat * 1.55;
  const topoMorph = isLive
    ? (audioMetrics.melody * 0.28 + audioMetrics.micro * 0.55 + audioMetrics.beat * 1.15) * (0.45 + 0.75 * energy)
    : 0;
  const topoGlitch = audioMetrics.beat > 0.52 ? Math.min(0.65, (audioMetrics.beat - 0.52) * 1.35) * (0.35 + 0.9 * energy) : 0;

  const orbLevel = isLive
    ? Math.min(
        1.2,
        0.06 +
          audioMetrics.melody * (0.5 - 0.08 * energy) +
          audioMetrics.micro * (0.3 + 0.26 * energy) +
          audioMetrics.beat * (0.34 + 0.6 * energy) +
          audioMetrics.snare * (0.18 + 0.28 * energy) +
          audioMetrics.high * (0.14 + 0.18 * energy)
      )
    : Math.min(1.15, 0.12 + audioMetrics.level * 1.05 + audioMetrics.micro * 0.35);
  const orbScale = isLive
    ? 0.94 +
      audioMetrics.melody * 0.09 +
      audioMetrics.micro * (0.03 + 0.04 * energy) +
      audioMetrics.beat * (0.08 + 0.16 * energy) +
      audioMetrics.snare * (0.04 + 0.05 * energy)
    : 0.92 + audioMetrics.level * 0.22 + audioMetrics.melody * 0.06;
  const orbGlowPx = isLive
    ? Math.round(12 + audioMetrics.beat * (12 + 24 * energy) + audioMetrics.melody * 16 + audioMetrics.high * 12)
    : Math.round(12 + audioMetrics.level * 34);
  const orbGlowAlpha = isLive
    ? Math.min(0.95, 0.28 + audioMetrics.beat * (0.25 + 0.32 * energy) + audioMetrics.melody * 0.22).toFixed(2)
    : Math.min(0.9, 0.28 + audioMetrics.level * 0.55).toFixed(2);

  // blue blob tempo: slow ballads drift and ripple lazily, EDM snaps along
  const orbSpeed = isLive
    ? 0.45 +
      energy * 0.55 +
      audioMetrics.melody * (0.75 + 0.75 * energy) +
      audioMetrics.micro * (0.65 + 1.25 * energy) +
      audioMetrics.beat * (1.0 + 2.3 * energy) +
      audioMetrics.high * (0.55 + 1.1 * energy)
    : 0.7 + audioMetrics.level * 1.6;

  return (
    <div className="stage" data-phase={phase}>
      <TargetCursor
        spinDuration={2}
        hideDefaultCursor
        parallaxOn
        cursorColor="#38f2ff"
        cursorColorOnTarget="#ff3df2"
      />

      {showComponentBackdrop ? (
        <div className="custom-backdrop" aria-hidden="true">
          <ReactiveBackdrop item={equippedBg} metrics={audioMetrics} isLive={isLive} />
        </div>
      ) : showTopography ? (
        <div className="topo-backdrop" aria-hidden="true">
          <Topography
            color={bgTheme.topo}
            lineCount={22}
            lineWidth={topoLineWidth}
            elevation={topoElevation}
            foreground={0.22}
            tilt={34}
            speed={0.05 + energy * 0.5}
            morph={topoMorph}
            glow={topoGlow}
            depthOfField={0.35}
            fog={0.38}
            brightness={topoBrightness}
            glitch={topoGlitch}
            beatTrigger={audioMetrics.beatCount}
            mouseInteraction={false}
            parallax={0}
            clickEffect="none"
            intro={false}
          />
        </div>
      ) : (
        <>
          <div className="waves-backdrop" aria-hidden="true">
            <SlicedWaves
              color1={bgTheme.wave1}
              color2={bgTheme.wave2}
              color3={bgTheme.wave3}
              ribbons={3}
              spacing={28}
              perspective={0.45}
              blur={0.6}
              glow={1}
              position={0.74}
              fade={0}
              opacity={0.78}
              speed={0.3 + energy * 1.1}
              mouseInteraction
            />
          </div>
          <div className="rays-backdrop" aria-hidden="true">
            <ParticleRays
              color={bgTheme.ray}
              particleColor={bgTheme.particle}
              intensity={0.9 + energy * 0.35}
              angle={0}
              spread={1.15}
              length={1.05}
              particleCount={14000}
              speed={0.45 + energy * 0.95}
              sparkle={0.8 + energy * 0.55}
              rippleStrength={0.85 + energy * 0.6}
              intro
            />
          </div>
        </>
      )}

      <canvas ref={canvasRef} className="viz-canvas viz-canvas--bars" />

      <div className="orb-center" aria-hidden="true">
        <div
          className="orb-pulse"
          style={{
            transform: `scale(${orbScale.toFixed(3)})`,
            filter: `drop-shadow(0 0 ${orbGlowPx}px rgba(56, 242, 255, ${orbGlowAlpha}))`,
          }}
        >
          <SignalOrb
            state="speaking"
            level={orbLevel}
            size="clamp(210px, 34vmin, 310px)"
            color={equippedBlob?.color || '#2852f5'}
            highlight={equippedBlob?.highlight || '#38f2ff'}
            variant={equippedBlob?.blobStyle || 'orb'}
            speed={orbSpeed}
            intensity={
              isLive
                ? 0.8 + audioMetrics.melody * 0.4 + audioMetrics.beat * (0.5 + 0.7 * energy) + audioMetrics.snare * 0.45
                : 0.9 + audioMetrics.level * 0.85
            }
            sensitivity={isLive ? 1.75 : 1.7}
            followPointer={false}
            ariaLabel="Music-reactive signal orb"
          />
        </div>
      </div>

      <canvas ref={cdCanvasRef} className="viz-canvas viz-canvas--cd" />
      <div className="scanlines" aria-hidden="true" />

      <div className="ui">
        <div className="ui-toggle-corner">
          <button
            type="button"
            className={`specular-button btn-pixel btn-pixel--uitoggle cursor-target${uiHidden ? ' is-hidden' : ''}`}
            data-cursor-label={uiHidden ? 'SHOW UI' : 'HIDE UI'}
            onClick={() => setUiHidden((v) => !v)}
            aria-label={uiHidden ? 'Show UI' : 'Hide all UI'}
            aria-pressed={uiHidden}
          >
            {uiHidden ? 'SHOW UI' : 'HIDE UI'}
          </button>
        </div>

        {!uiHidden && (
          <>
            {showChrome && (
              <header className="chrome-top">
                <h1 className="heading">THE VISUALIZER</h1>
              </header>
            )}

        <div className="chrome-corner">
          <button
            type="button"
            className="coin-hud cursor-target"
            data-cursor-label="SHOP"
            onClick={() => setMarketOpen(true)}
            aria-label={`${wallet.credits} credits — open shop`}
          >
            <PixelCoin size={20} bob />
            <span className="coin-hud__count" key={wallet.credits}>
              {wallet.credits}
            </span>
          </button>

          <RatingsMenu
            open={menuOpen}
            ratings={ratings}
            onToggle={() => setMenuOpen((v) => !v)}
            onClose={() => setMenuOpen(false)}
            onClear={() => setRatings([])}
            onShop={() => setMarketOpen(true)}
            onAddFiles={() => audioInputRef.current?.click()}
            onCdFile={() => cdInputRef.current?.click()}
          />
        </div>

        {toast && (
          <div className="coin-toast" key={toast.id} role="status" aria-live="polite">
            {toast.text}
          </div>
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
          <>
            <TracklistCard
              tracks={tracks}
              selected={selected}
              onSelect={setSelected}
              onAddFiles={() => audioInputRef.current?.click()}
              onRemove={removeTrack}
              focused={listFocus}
            />
            <HomeDeckCard
              track={track}
              selected={selected}
              totalTracks={tracks.length}
              cdName={cdName}
              ratingsCount={ratings.length}
              onCdFile={() => cdInputRef.current?.click()}
              onAddFiles={() => audioInputRef.current?.click()}
              onOpenRatings={() => setMenuOpen(true)}
            />
          </>
        )}

        <div className="bottom-dock">
          {phase !== PHASE.IDLE && (
            <SpecularButton
              size="sm"
              radius={0}
              className="btn-pixel btn-pixel--shop cursor-target"
              data-cursor-label="SHOP"
              textColor="#06131a"
              lineColor="#ffffff"
              baseColor="#2b1030"
              tint="#ff3df2"
              tintOpacity={0.9}
              intensity={1.15}
              onClick={() => setMarketOpen(true)}
            >
              <PixelCoin size={13} /> {wallet.credits} SHOP
            </SpecularButton>
          )}

          {phase === PHASE.HOME && (
            <SpecularButton
              size="md"
              radius={0}
              className="btn-pixel btn-pixel--start cursor-target"
              data-cursor-label="PLAY DISC"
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
            <ActionPanel
              onHome={() => goHome(false)}
              onSelectNew={() => setPickerOpen(true)}
              onRate={() => setRatingOpen(true)}
              onShop={() => setMarketOpen(true)}
              hasRated={hasRatedRun}
            />
          )}
        </div>

        {ratingOpen && (
          <RatingModal
            trackName={track?.name}
            onSubmit={handleRatingSubmit}
            onClose={() => setRatingOpen(false)}
          />
        )}

        {pickerOpen && (
          <SongPickerModal
            tracks={tracks}
            selected={selected}
            onSelect={startTrack}
            onAddFiles={() => audioInputRef.current?.click()}
            onRemove={removeTrack}
            onClose={() => setPickerOpen(false)}
          />
        )}

            {marketOpen && (
              <MarketModal
                wallet={wallet}
                owned={cosmetics.owned}
                equipped={cosmetics.equipped}
                onBuy={handleBuy}
                onEquip={handleEquip}
                onClose={() => setMarketOpen(false)}
                metrics={audioMetrics}
                isLive={isLive}
              />
            )}
          </>
        )}
      </div>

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
