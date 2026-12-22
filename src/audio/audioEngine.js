// Web Audio API engine: master bus -> AnalyserNode -> destination.
// Everything audible (media, static, robotic voice) is routed through the
// analyser so the pixel equalizer reacts to all of it.

let ctx = null;
let master = null;
let analyser = null;
let mediaSource = null;
let noiseBuffer = null;
let staticNodes = null;
let voiceNodes = null;

const softClip = (k = 6) => {
  const n = 1024;
  const curve = new Float32Array(n);
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * k) / norm;
  }
  return curve;
};

export function initAudio(audioEl) {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    master.connect(analyser);
    analyser.connect(ctx.destination);
  }
  if (audioEl && !mediaSource && ctx.createMediaElementSource) {
    try {
      mediaSource = ctx.createMediaElementSource(audioEl);
      mediaSource.connect(master);
    } catch (err) {
      mediaSource = null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function getAnalyser() {
  return analyser;
}

export function getCtx() {
  return ctx;
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function getNoiseBuffer() {
  if (noiseBuffer || !ctx) return noiseBuffer;
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * 3);
  const buf = ctx.createBuffer(1, len, rate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.07 * white) / 1.07;
    const crack = Math.random() < 0.0008 ? (Math.random() * 2 - 1) * 1.6 : 0;
    d[i] = Math.max(-1, Math.min(1, (white * 0.8 + last * 1.7 + crack) * 0.62));
  }
  noiseBuffer = buf;
  return buf;
}

/* ------------------------------------------------------ retro seek static */

export function playSeekStatic(duration = 3.6, level = 0.3) {
  if (!ctx) return 0;
  stopSeekStatic();
  const t0 = ctx.currentTime + 0.02;

  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer();
  src.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.85;
  bp.frequency.setValueAtTime(420, t0);
  bp.frequency.exponentialRampToValueAtTime(7400, t0 + duration * 0.55);
  bp.frequency.exponentialRampToValueAtTime(620, t0 + duration);

  const grit = ctx.createWaveShaper();
  grit.curve = softClip(7);
  grit.oversample = '2x';

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 170;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(level, t0 + 0.09);
  const steps = Math.max(5, Math.floor(duration / 0.17));
  for (let i = 1; i < steps; i++) {
    const tt = t0 + (duration * i) / steps;
    g.gain.linearRampToValueAtTime(Math.max(0.03, level * (0.5 + Math.random() * 0.85)), tt);
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  src.connect(bp);
  bp.connect(grit);
  grit.connect(hp);
  hp.connect(g);
  g.connect(master);

  // slow "laser seek" whine sweeping with the filter
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(170, t0);
  osc.frequency.exponentialRampToValueAtTime(1600, t0 + duration * 0.55);
  osc.frequency.exponentialRampToValueAtTime(230, t0 + duration);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, t0);
  og.gain.exponentialRampToValueAtTime(0.055, t0 + Math.min(0.4, duration * 0.25));
  og.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(og);
  og.connect(master);

  src.start(t0);
  osc.start(t0);
  const stopAt = t0 + duration + 0.2;
  src.stop(stopAt);
  osc.stop(stopAt);

  staticNodes = { src, osc, g, og };
  return duration;
}

export function stopSeekStatic(fade = 0.14) {
  if (!staticNodes || !ctx) {
    staticNodes = null;
    return;
  }
  const { src, osc, g, og } = staticNodes;
  staticNodes = null;
  try {
    const t = ctx.currentTime;
    for (const param of [g.gain, og.gain]) {
      param.cancelScheduledValues(t);
      param.setValueAtTime(Math.max(0.0001, param.value), t);
      param.linearRampToValueAtTime(0.0001, t + fade);
    }
    src.stop(t + fade + 0.05);
    osc.stop(t + fade + 0.05);
  } catch {
    /* already stopped */
  }
}

/* ------------------------------------- robotic 16-bit formant vocoder voice */

const VOX_CONNECTED = [
  { burst: true, dur: 0.045, f: 3000 },
  { f: [520, 1400, 2450], dur: 0.11, amp: 0.5 },
  { f: [300, 1150, 2350], dur: 0.1, amp: 0.42 },
  { f: [620, 1900, 2550], dur: 0.15, amp: 0.55 },
  { burst: true, dur: 0.05, f: 2400 },
  { burst: true, dur: 0.045, f: 4400 },
  { f: [430, 1950, 2600], dur: 0.1, amp: 0.5 },
  { f: [330, 1750, 2500], dur: 0.12, amp: 0.45 },
];

const VOX_DISCONNECTED = [
  { f: [330, 1700, 2500], dur: 0.07, amp: 0.45 },
  { f: [430, 1950, 2600], dur: 0.08, amp: 0.5 },
  { burst: true, dur: 0.1, f: 6600 },
  { burst: true, dur: 0.045, f: 2600 },
  { f: [520, 1400, 2450], dur: 0.1, amp: 0.5 },
  { f: [300, 1150, 2350], dur: 0.09, amp: 0.42 },
  { f: [620, 1900, 2550], dur: 0.14, amp: 0.55 },
  { burst: true, dur: 0.045, f: 2600 },
  { burst: true, dur: 0.04, f: 4600 },
  { f: [430, 1950, 2600], dur: 0.09, amp: 0.5 },
  { f: [330, 1750, 2500], dur: 0.12, amp: 0.45 },
];

export function cancelVoice(fade = 0.06) {
  if (!voiceNodes || !ctx) {
    voiceNodes = null;
    return;
  }
  const { out, sources } = voiceNodes;
  voiceNodes = null;
  try {
    const t = ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
    out.gain.linearRampToValueAtTime(0.0001, t + fade);
    for (const s of sources) s.stop(t + fade + 0.03);
  } catch {
    /* already stopped */
  }
}

/** Synthesizes a robotic formant-vocoder utterance. Returns its duration (s). */
export function speakVocal(word = 'connected') {
  if (!ctx) return 0;
  cancelVoice();
  const segs = word.toLowerCase().startsWith('dis') ? VOX_DISCONNECTED : VOX_CONNECTED;
  const t0 = ctx.currentTime + 0.03;
  const gap = 0.015;

  const carrier = ctx.createOscillator();
  carrier.type = 'sawtooth';
  carrier.frequency.setValueAtTime(126, t0);

  // ring-modulator for the classic vocoder buzz
  const ring = ctx.createGain();
  ring.gain.value = 1;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.value = 44;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.8;
  lfo.connect(lfoGain);
  lfoGain.connect(ring.gain);
  carrier.connect(ring);

  const mix = ctx.createGain();
  mix.gain.value = 1;

  const dry = ctx.createGain();
  dry.gain.value = 0.34;
  ring.connect(dry);
  dry.connect(mix);

  const freqs = [500, 1500, 2500];
  const qs = [10, 11, 9];
  const gains = [1, 0.68, 0.38];
  const formants = freqs.map((f, i) => {
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = qs[i];
    filt.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = gains[i];
    ring.connect(filt);
    filt.connect(g);
    g.connect(mix);
    return filt;
  });

  // unvoiced consonant bursts (k / t / s)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer();
  noise.loop = true;
  const nf = ctx.createBiquadFilter();
  nf.type = 'bandpass';
  nf.frequency.value = 3200;
  nf.Q.value = 1.1;
  const ng = ctx.createGain();
  ng.gain.value = 0.0001;
  noise.connect(nf);
  nf.connect(ng);
  ng.connect(mix);

  const shaper = ctx.createWaveShaper();
  shaper.curve = softClip(4);
  const out = ctx.createGain();
  out.gain.value = 0.0001;
  mix.connect(shaper);
  shaper.connect(out);
  out.connect(master);

  let t = t0;
  let i = 0;
  for (const seg of segs) {
    if (seg.burst) {
      out.gain.setValueAtTime(0.0001, t);
      nf.frequency.setValueAtTime(seg.f || 3200, t);
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.5, t + 0.012);
      ng.gain.linearRampToValueAtTime(0.0001, t + seg.dur);
      t += seg.dur + gap;
      i++;
      continue;
    }
    const amp = seg.amp ?? 0.5;
    const glide = 0.028;
    formants.forEach((filt, k) => {
      const target = seg.f[k];
      filt.frequency.setValueAtTime(Math.max(80, filt.frequency.value), t);
      filt.frequency.exponentialRampToValueAtTime(target, t + glide);
    });
    carrier.frequency.setValueAtTime(126 + (i % 2 ? 7 : -5), t);
    ng.gain.setValueAtTime(0.0001, t);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(amp, t + 0.022);
    const hold = Math.max(t + 0.02, t + seg.dur - 0.035);
    out.gain.setValueAtTime(amp, hold);
    out.gain.linearRampToValueAtTime(0.0001, t + seg.dur);
    t += seg.dur + gap;
    i++;
  }

  const end = t + 0.12;
  out.gain.setValueAtTime(0.0001, Math.max(t, end - 0.1));
  for (const s of [carrier, lfo, noise]) s.start(t0);
  for (const s of [carrier, lfo, noise]) s.stop(end);

  voiceNodes = { out, sources: [carrier, lfo, noise] };
  return end - t0;
}

/** Optional native speech, layered alongside the synthesized voice. */
export function speakTTS(text) {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.95;
    utter.pitch = 0.2;
    utter.volume = 0.85;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function cancelTTS() {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    /* noop */
  }
}
