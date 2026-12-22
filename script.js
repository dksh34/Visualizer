const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const pCanvas = document.createElement('canvas');
const pCtx = pCanvas.getContext('2d');
const PIXEL_SCALE = 3;

let pw, ph, cx, cy;
function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  pw = pCanvas.width = Math.floor(window.innerWidth / PIXEL_SCALE);
  ph = pCanvas.height = Math.floor(window.innerHeight / PIXEL_SCALE);
  cx = Math.floor(pw / 2);
  cy = Math.floor(ph / 2);
  ctx.imageSmoothingEnabled = false;
  pCtx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', resize);
resize();

// Load & auto-clean the pixel CD image (strips solid white backgrounds automatically)
const cdImg = new Image();
cdImg.crossOrigin = 'anonymous';
let cleanCdCanvas = null;

cdImg.onload = () => {
  const off = document.createElement('canvas');
  off.width = cdImg.width;
  off.height = cdImg.height;
  const oCtx = off.getContext('2d');
  oCtx.imageSmoothingEnabled = false;
  oCtx.drawImage(cdImg, 0, 0);

  try {
    const imgData = oCtx.getImageData(0, 0, off.width, off.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245) {
        d[i + 3] = 0;
      }
    }
    oCtx.putImageData(imgData, 0, 0);
  } catch (e) {}
  cleanCdCanvas = off;
};
cdImg.onerror = () => {
  cleanCdCanvas = null;
};

const cdImageFile = document.getElementById('cdImageFile');
const cdImgLabel = document.getElementById('cdImgLabel');
cdImageFile.addEventListener('change', (e) => {
  const imgFile = e.target.files[0];
  if (!imgFile) return;
  cdImgLabel.textContent = imgFile.name.toUpperCase();
  cleanCdCanvas = null;
  cdImg.src = URL.createObjectURL(imgFile);
});

// DOM Elements
const topHudEl = document.getElementById('topHud');
const hudRightEl = document.getElementById('hudRight');
const headerEl = document.getElementById('header');
const uiEl = document.getElementById('ui');
const fileInput = document.getElementById('audioFiles');
const fileCountLabel = document.getElementById('fileCountLabel');
const loadDeckBtn = document.getElementById('loadDeckBtn');

const homeStartBar = document.getElementById('homeStartBar');
const homePlayBtn = document.getElementById('homePlayBtn');
const deckEl = document.getElementById('deck');
const discTotalEl = document.getElementById('discTotal');
const trackListEl = document.getElementById('trackList');
const addMoreBtn = document.getElementById('addMoreBtn');

const ytBar = document.getElementById('ytBar');
const seekBar = document.getElementById('seekBar');
const currTimeEl = document.getElementById('currTime');
const totTimeEl = document.getElementById('totTime');
const rwBtn = document.getElementById('rwBtn');
const mainTransportBtn = document.getElementById('mainTransportBtn');
const ffBtn = document.getElementById('ffBtn');

const postSongPanel = document.getElementById('postSongPanel');
const returnHomeBtn = document.getElementById('returnHomeBtn');
const selectNewBtn = document.getElementById('selectNewBtn');

const statusEl = document.getElementById('status');
const flashEl = document.getElementById('flash');

// Audio Engine State
let audioCtx = null;
let analyser = null;
let dataArray = null;
let currentSource = null;
let activeNodes = [];
let sequenceTimers = [];
let tracks = [];
let activeTrackIndex = 0;

let trackStartTime = 0;
let pausedAtOffset = 0;
let isSeeking = false;

let state = 'IDLE';
let angle = 0;
const CONSTANT_SPIN_SPEED = 0.045;
let colorPhase = 0;
let flashOpacity = 0;
let particles = [];

function initAudioEngine() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.78;
    dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.connect(audioCtx.destination);
  }
}

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files);
  if (!files.length) return;
  fileCountLabel.textContent = `DECODING ${files.length} DISC(S)...`;
  statusEl.textContent = `READING ${files.length} AUDIO STREAM(S)...`;
  initAudioEngine();

  for (let i = 0; i < files.length; i++) {
    try {
      const arrayBuffer = await files[i].arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrayBuffer);
      tracks.push({
        name: files[i].name.replace(/\.[^/.]+$/, ""),
        buffer: decoded
      });
    } catch (error) {
      console.error(`Unable to decode ${files[i].name}:`, error);
      statusEl.textContent = `DECODE ERROR // ${files[i].name.toUpperCase()}`;
    }
  }

  discTotalEl.textContent = tracks.length;
  fileCountLabel.textContent = tracks.length
    ? `${tracks.length} DISC(S) READY`
    : '[ NO VALID AUDIO FILES ]';
  renderTracklist();
  statusEl.textContent = tracks.length
    ? `${tracks.length} DISC(S) MOUNTED`
    : 'NO VALID AUDIO DISCS';
  loadDeckBtn.disabled = tracks.length === 0;
  e.target.value = '';
});

addMoreBtn.addEventListener('click', () => fileInput.click());

loadDeckBtn.addEventListener('click', () => {
  uiEl.classList.add('hidden');
  goToHomeScreen();
});

function goToHomeScreen() {
  clearTimers();
  stopAllAudio();
  state = 'HOME';
  pausedAtOffset = 0;

  headerEl.classList.remove('hidden');
  topHudEl.classList.remove('hidden');
  hudRightEl.textContent = 'SAMPLING: 44.1kHz // STEREO // BUFFER: OK';

  deckEl.style.display = 'flex';
  homeStartBar.style.display = 'flex';
  ytBar.style.display = 'none';
  postSongPanel.style.display = 'none';

  statusEl.style.bottom = '115px';
  statusEl.style.color = '#8c96ab';
  statusEl.textContent = `READY // DISC 0${activeTrackIndex + 1}`;
  renderTracklist();
}

function renderTracklist() {
  trackListEl.innerHTML = '';
  tracks.forEach((t, idx) => {
    const div = document.createElement('div');
    div.className = 'track-item' + (idx === activeTrackIndex ? ' active' : '');
    div.textContent = `${idx === activeTrackIndex ? '► ' : '  '}0${idx + 1} // ${t.name.toUpperCase()}`;
    div.onclick = () => {
      activeTrackIndex = idx;
      renderTracklist();
      statusEl.textContent = `READY // DISC 0${idx + 1}`;
    };
    trackListEl.appendChild(div);
  });
}

function clearTimers() {
  sequenceTimers.forEach(t => clearTimeout(t));
  sequenceTimers = [];
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function stopAllAudio() {
  if (currentSource) {
    currentSource.onended = null;
    try { currentSource.stop(); } catch (e) {}
    currentSource.disconnect();
    currentSource = null;
  }
  activeNodes.forEach(node => {
    try { node.stop(); } catch (e) {}
    try { node.disconnect(); } catch (e) {}
  });
  activeNodes = [];
}

function playSlowRetroStatic(duration) {
  const sampleRate = audioCtx.sampleRate;
  const totalSamples = Math.floor(sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, totalSamples, sampleRate);
  const data = buffer.getChannelData(0);

  let holdSample = 0;
  const downsampleFactor = 8;

  for (let i = 0; i < totalSamples; i++) {
    if (i % downsampleFactor === 0) holdSample = Math.random() * 2 - 1;
    const slowPulse = 0.35 + 0.65 * Math.pow(Math.sin((i / sampleRate) * Math.PI * 2.2), 2);
    const pop = Math.random() > 0.996 ? (Math.random() * 2 - 1) * 1.4 : 0;
    data[i] = (holdSample * 0.45 * slowPulse) + pop;
  }

  const src = audioCtx.createBufferSource();
  src.buffer = buffer;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(950, audioCtx.currentTime);
  filter.Q.value = 1.4;

  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.42, audioCtx.currentTime + 0.6);
  gain.gain.setValueAtTime(0.38, audioCtx.currentTime + duration - 0.5);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(analyser);
  src.start();
  activeNodes.push(src);
}

function playRoboticVoice(word) {
  if ('speechSynthesis' in window) {
    try {
      const utter = new SpeechSynthesisUtterance(word);
      utter.pitch = 0.7;
      utter.rate = 0.85;
      utter.volume = 1.0;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  const now = audioCtx.currentTime;
  const isConnected = word === 'Connected';

  const phonemes = isConnected
    ? [
        [0.00, 0.16, 130, 700, 1200],
        [0.20, 0.24, 155, 500, 1850],
        [0.48, 0.34, 140, 420, 1600]
      ]
    : [
        [0.00, 0.16, 155, 400, 2100],
        [0.20, 0.16, 140, 700, 1200],
        [0.40, 0.22, 125, 500, 1850],
        [0.66, 0.36, 105, 380, 1500]
      ];

  phonemes.forEach(([offset, dur, pitch, f1, f2]) => {
    const osc = audioCtx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch, now + offset);
    osc.frequency.linearRampToValueAtTime(pitch * 0.92, now + offset + dur);

    const filter1 = audioCtx.createBiquadFilter();
    filter1.type = 'bandpass';
    filter1.frequency.setValueAtTime(f1, now + offset);
    filter1.Q.value = 4.5;

    const filter2 = audioCtx.createBiquadFilter();
    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(f2, now + offset);
    filter2.Q.value = 5.0;

    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.001, now + offset);
    env.gain.linearRampToValueAtTime(0.45, now + offset + 0.04);
    env.gain.setValueAtTime(0.4, now + offset + dur - 0.06);
    env.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

    osc.connect(filter1);
    osc.connect(filter2);
    filter1.connect(env);
    filter2.connect(env);
    env.connect(analyser);

    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.02);
    activeNodes.push(osc);
  });
}

function playBufferFromOffset(offset) {
if (!tracks.length || !tracks[activeTrackIndex]) return;
  stopAllAudio();
  const track = tracks[activeTrackIndex];
const safeOffset = Math.max(0, Math.min(offset, Math.max(0, track.buffer.duration - 0.05)));
currentSource = audioCtx.createBufferSource();
currentSource.buffer = track.buffer;
currentSource.connect(analyser);
trackStartTime = audioCtx.currentTime - safeOffset;
pausedAtOffset = safeOffset;
currentSource.start(0, safeOffset);
state = 'PLAYING';
headerEl.classList.add('hidden');
topHudEl.classList.add('hidden');
mainTransportBtn.innerHTML = '❚❚ PAUSE';
mainTransportBtn.className = 'pixel-btn';
currentSource.onended = () => {
  if (state === 'PLAYING' && (audioCtx.currentTime - trackStartTime) >= track.buffer.duration - 0.25) {
    triggerOutroSequence();
  }
};
}
function startFullSequence(idx) {
if (!tracks.length || !tracks[idx]) return;
if (audioCtx.state === 'suspended') audioCtx.resume();
clearTimers();
stopAllAudio();
activeTrackIndex = idx;
const track = tracks[idx];
pausedAtOffset = 0;
headerEl.classList.add('hidden');
topHudEl.classList.add('hidden');
deckEl.style.display = 'none';
homeStartBar.style.display = 'none';
postSongPanel.style.display = 'none';
ytBar.style.display = 'none';
seekBar.max = track.buffer.duration;
seekBar.value = 0;
currTimeEl.textContent = '00:00';
totTimeEl.textContent = formatTime(track.buffer.duration);
flashOpacity = 1;
state = 'INTRO_STATIC';
statusEl.style.bottom = '135px';
statusEl.style.color = '#8c96ab';
statusEl.textContent = `READING SECTOR // ${track.name.toUpperCase()}`;
playSlowRetroStatic(3.6);
const t1 = setTimeout(() => {
state = 'CONNECTED';
statusEl.style.color = '#00f0ff';
statusEl.textContent = 'CONNECTED';
flashOpacity = 0.85;
playRoboticVoice('Connected');
}, 3600);
const t2 = setTimeout(() => {
statusEl.textContent = '';
ytBar.style.display = 'flex';
playBufferFromOffset(0);
}, 4750);
sequenceTimers.push(t1, t2);
}
function triggerOutroSequence() {
stopAllAudio();
state = 'OUTRO_STATIC';
seekBar.value = tracks[activeTrackIndex].buffer.duration;
currTimeEl.textContent = formatTime(tracks[activeTrackIndex].buffer.duration);
statusEl.style.bottom = '135px';
statusEl.style.color = '#8c96ab';
statusEl.textContent = 'END OF TRACK // UNMOUNTING...';
playSlowRetroStatic(3.2);
const t1 = setTimeout(() => {
state = 'DISCONNECTED';
statusEl.style.color = '#ff00aa';
statusEl.textContent = 'DISCONNECTED';
playRoboticVoice('Disconnected');
}, 3200);
const t2 = setTimeout(() => {
state = 'ENDED';
headerEl.classList.remove('hidden');
topHudEl.classList.remove('hidden');
hudRightEl.textContent = 'SAMPLING: 44.1kHz // DISCONNECTED';
statusEl.style.color = '#ff00aa';
statusEl.textContent = 'DISCONNECTED // SESSION TERMINATED';
mainTransportBtn.innerHTML = '↺ REPLAY';
mainTransportBtn.className = 'pixel-btn';
postSongPanel.style.display = 'flex';
}, 4600);
sequenceTimers.push(t1, t2);
}
homePlayBtn.addEventListener('click', () => startFullSequence(activeTrackIndex));
mainTransportBtn.addEventListener('click', () => {
if (state === 'PLAYING') {
pausedAtOffset = audioCtx.currentTime - trackStartTime;
stopAllAudio();
state = 'PAUSED';
mainTransportBtn.innerHTML = '▶ PLAY';
} else if (state === 'PAUSED') {
playBufferFromOffset(pausedAtOffset);
} else if (state === 'ENDED') {
startFullSequence(activeTrackIndex);
}
});
rwBtn.addEventListener('click', () => {
if (state !== 'PLAYING' && state !== 'PAUSED' && state !== 'ENDED') return;
if (state === 'ENDED') {
postSongPanel.style.display = 'none';
statusEl.textContent = '';
}
const currentPos = state === 'PLAYING' ? (audioCtx.currentTime - trackStartTime) : pausedAtOffset;
const target = Math.max(0, currentPos - 10);
if (state === 'PAUSED') {
pausedAtOffset = target;
seekBar.value = target;
currTimeEl.textContent = formatTime(target);
} else {
playBufferFromOffset(target);
}
});
ffBtn.addEventListener('click', () => {
if (state !== 'PLAYING' && state !== 'PAUSED') return;
const dur = tracks[activeTrackIndex].buffer.duration;
const currentPos = state === 'PLAYING' ? (audioCtx.currentTime - trackStartTime) : pausedAtOffset;
const target = Math.min(dur - 0.3, currentPos + 10);
if (state === 'PAUSED') {
pausedAtOffset = target;
seekBar.value = target;
currTimeEl.textContent = formatTime(target);
} else {
playBufferFromOffset(target);
}
});
seekBar.addEventListener('input', () => {
isSeeking = true;
currTimeEl.textContent = formatTime(parseFloat(seekBar.value));
});
seekBar.addEventListener('change', () => {
isSeeking = false;
const target = parseFloat(seekBar.value);
if (state === 'ENDED') {
postSongPanel.style.display = 'none';
statusEl.textContent = '';
}
if (state === 'PAUSED') {
pausedAtOffset = target;
} else {
playBufferFromOffset(target);
}
});
returnHomeBtn.addEventListener('click', () => goToHomeScreen());
selectNewBtn.addEventListener('click', () => goToHomeScreen());
function drawCdImage(radius, isReactive) {
const size = Math.round(radius * 2);
const jitterX = (state === 'INTRO_STATIC' || state === 'OUTRO_STATIC') ? Math.round((Math.random() - 0.5) * 2) : 0;
const jitterY = (state === 'INTRO_STATIC' || state === 'OUTRO_STATIC') ? Math.round((Math.random() - 0.5) * 2) : 0;
pCtx.save();
pCtx.translate(cx + jitterX, cy + jitterY);
pCtx.rotate(angle);
pCtx.imageSmoothingEnabled = false;
const sourceImg = cleanCdCanvas || (cdImg.complete && cdImg.naturalWidth > 0 ? cdImg : null);
if (sourceImg) {
pCtx.drawImage(sourceImg, -radius, -radius, size, size);
if (isReactive) {
pCtx.globalCompositeOperation = 'color';
pCtx.fillStyle = `hsla(${colorPhase}, 90%, 55%, 0.35)`;
pCtx.beginPath();
pCtx.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
pCtx.fill();
pCtx.globalCompositeOperation = 'source-over';
}
} else {
pCtx.fillStyle = '#b8c6db';
pCtx.beginPath();
pCtx.arc(0, 0, radius, 0, Math.PI * 2);
pCtx.fill();
pCtx.fillStyle = '#060608';
pCtx.beginPath();
pCtx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
pCtx.fill();
}
pCtx.restore();
}
function animate() {
requestAnimationFrame(animate);
if (state === 'PLAYING' && !isSeeking && tracks[activeTrackIndex]) {
const elapsed = audioCtx.currentTime - trackStartTime;
seekBar.value = elapsed;
currTimeEl.textContent = formatTime(elapsed);
}
const isLoudAudio = ['INTRO_STATIC', 'CONNECTED', 'PLAYING', 'OUTRO_STATIC', 'DISCONNECTED'].includes(state);
const isAmbientStopped = ['PAUSED', 'ENDED'].includes(state);
pCtx.fillStyle = (isLoudAudio || isAmbientStopped) ? 'rgba(6, 6, 8, 0.36)' : 'rgba(6, 6, 8, 0.9)';
pCtx.fillRect(0, 0, pw, ph);
if (flashOpacity > 0) {
flashEl.style.opacity = flashOpacity;
flashOpacity = Math.max(0, flashOpacity - 0.025);
}
angle += CONSTANT_SPIN_SPEED;
colorPhase = (colorPhase + 0.7) % 360;
const baseR = Math.floor(Math.min(pw, ph) * 0.21);
if ((isLoudAudio || isAmbientStopped) && analyser) {
let bass = 0;
if (isLoudAudio) {
analyser.getByteFrequencyData(dataArray);
for (let i = 0; i < 10; i++) bass += dataArray[i];
bass /= (10 * 255);
} else {
bass = 0.04 + Math.sin(angle * 2) * 0.02;
}
const dynR = Math.round(baseR + bass * 8);
const numBars = 64;
for (let i = 0; i < numBars; i++) {
let val;
if (isLoudAudio) {
const binIndex = Math.floor((i % (numBars / 2)) * (dataArray.length * 0.65 / (numBars / 2)));
val = dataArray[binIndex] / 255;
} else {
val = 0.14 + Math.sin(i * 0.45 + angle * 2.5) * 0.06 + Math.random() * 0.06;
}
const maxBlocks = isLoudAudio ? 14 : 5;
const activeBlocks = Math.max(1, Math.round(val * maxBlocks));
const theta = (i / numBars) * Math.PI * 2;
const cosT = Math.cos(theta);
const sinT = Math.sin(theta);
const innerGap = isAmbientStopped ? 9 : 6;
const barHue = (colorPhase + (i / numBars) * 360) % 360;
for (let b = 0; b < activeBlocks; b++) {
const dist = dynR + innerGap + b * 3;
const bx = Math.round(cx + cosT * dist);
const by = Math.round(cy + sinT * dist);
const blockHue = (barHue + b * 6) % 360;
const lightness = isAmbientStopped ? 55 : (58 + (b / maxBlocks) * 18);
const alpha = isAmbientStopped ? 0.55 : 0.95;
pCtx.fillStyle = `hsla(${blockHue}, 95%, ${lightness}%, ${alpha})`;
pCtx.fillRect(bx - 1, by - 1, 2, 2);
}
if (isLoudAudio && val > 0.72 && Math.random() > 0.68) {
const tipDist = dynR + innerGap + activeBlocks * 3 + 2;
particles.push({
x: cx + cosT * tipDist,
y: cy + sinT * tipDist,
vx: cosT * (0.7 + Math.random() * 0.9),
vy: sinT * (0.7 + Math.random() * 0.9),
life: 26,
color: val > 0.86 ? '#ffffff' : `hsl(${barHue}, 95%, 68%)`
});
}
}
if (isLoudAudio && bass > 0.58) {
pCtx.strokeStyle = `hsla(${colorPhase}, 90%, 72%, 0.35)`;
pCtx.lineWidth = 1;
pCtx.beginPath();
pCtx.arc(cx, cy, dynR + Math.round(bass * 32), 0, Math.PI * 2);
pCtx.stroke();
}
for (let i = particles.length - 1; i >= 0; i--) {
const pt = particles[i];
pt.x += pt.vx;
pt.y += pt.vy;
pt.life--;
pCtx.fillStyle = pt.color;
pCtx.fillRect(Math.round(pt.x), Math.round(pt.y), 1, 1);
if (pt.life <= 0) particles.splice(i, 1);
}
drawCdImage(dynR, isLoudAudio);
} else {
drawCdImage(baseR, false);
}
ctx.clearRect(0, 0, canvas.width, canvas.height);
ctx.drawImage(pCanvas, 0, 0, canvas.width, canvas.height);
}
animate();