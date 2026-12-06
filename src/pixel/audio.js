// 소리: 전부 WebAudio로 즉석에서 합성한다 (녹음 파일 없음, 저작권 걱정 없음).
// 바다 물결, 오름 바람, 동굴 물방울, 발소리, 빗창, 불씨, 잡귀, 숨비소리(해녀가 물 위로 올라와 내쉬는 휘파람 소리),
// 그리고 제주 민요 음계(계면조 느낌의 5음)로 조용히 흐르는 배경 가락.
let ctx = null, master = null, sfxBus = null, ambBus = null, musBus = null, muted = false, volume = 0.8;
let noiseBuf = null;
const amb = {};

function init() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(master);
  ambBus = ctx.createGain(); ambBus.gain.value = 0.5; ambBus.connect(master);
  musBus = ctx.createGain(); musBus.gain.value = 0.22; musBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// browsers only allow sound after a key or click
export function unlock() { init(); if (ctx.state === 'suspended') ctx.resume(); resumeMusic(); }
export const soundAsleep = () => !ctx || ctx.state !== 'running';
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : volume; return muted; }
export function setVolume(v) { volume = v; if (master && !muted) master.gain.value = v; }
export function getVolume() { return volume; }

function noise(dur, { type = 'bandpass', f = 1000, q = 1, f2, gain = 0.5, attack = 0.005, bus = sfxBus, at = 0 } = {}) {
  const t0 = ctx.currentTime + at;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, t0); flt.Q.value = q;
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt).connect(g).connect(bus); src.start(t0, Math.random()); src.stop(t0 + dur + 0.05);
}
function tone(freq, dur, { type = 'sine', gain = 0.3, f2, attack = 0.005, bus = sfxBus, at = 0, vib = 0 } = {}) {
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t0); l.stop(t0 + dur); }
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(bus); o.start(t0); o.stop(t0 + dur + 0.05);
}

const SFX = {
  step: (o = {}) => noise(0.07, { type: 'lowpass', f: o.soft ? 500 : 900, gain: 0.08 + Math.random() * 0.04 }),
  swing: () => noise(0.16, { type: 'bandpass', f: 600, f2: 2400, q: 1.2, gain: 0.35, attack: 0.02 }),
  hit: () => { noise(0.12, { type: 'lowpass', f: 700, gain: 0.5 }); tone(140, 0.12, { type: 'triangle', f2: 70, gain: 0.35 }); },
  block: () => { tone(1320, 0.4, { gain: 0.12 }); tone(1980, 0.5, { gain: 0.08, at: 0.03 }); },
  dissolve: () => { noise(0.7, { type: 'bandpass', f: 1800, f2: 200, q: 2, gain: 0.25, attack: 0.05 }); tone(320, 0.6, { type: 'sine', f2: 90, gain: 0.12 }); },
  hurt: () => { tone(220, 0.25, { type: 'square', f2: 110, gain: 0.12 }); noise(0.15, { type: 'lowpass', f: 400, gain: 0.3 }); },
  ember: () => { noise(0.35, { type: 'highpass', f: 2500, gain: 0.15, attack: 0.01 }); tone(180, 0.3, { type: 'sawtooth', f2: 420, gain: 0.05 }); },
  burst: () => { noise(0.4, { type: 'lowpass', f: 1200, f2: 200, gain: 0.4 }); },
  wall: () => { noise(0.3, { type: 'lowpass', f: 300, gain: 0.5 }); tone(90, 0.3, { type: 'triangle', gain: 0.3 }); },
  glide: () => noise(0.7, { type: 'bandpass', f: 400, f2: 1400, q: 0.8, gain: 0.25, attack: 0.15 }),
  splash: () => { noise(0.35, { type: 'bandpass', f: 1200, f2: 500, q: 0.7, gain: 0.3 }); },
  // 숨비소리: the whistle a haenyeo lets out on surfacing — a breathy falling whistle
  sumbi: () => { tone(2100, 0.9, { type: 'sine', f2: 1500, gain: 0.1, attack: 0.04, vib: 18 }); noise(0.9, { type: 'bandpass', f: 1900, f2: 1400, q: 6, gain: 0.12, attack: 0.04 }); },
  pick: () => { tone(988, 0.12, { gain: 0.15 }); tone(1319, 0.2, { gain: 0.15, at: 0.08 }); },
  blip: () => tone(880, 0.05, { type: 'square', gain: 0.04 }),
  talk: () => tone(520 + Math.random() * 60, 0.04, { type: 'triangle', gain: 0.05 }),
  get: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.14, at: i * 0.12 })); tone(1568, 1.2, { gain: 0.08, at: 0.5, vib: 8 }); },
  iris: () => noise(0.9, { type: 'bandpass', f: 300, f2: 1800, q: 0.6, gain: 0.12, attack: 0.3 }),
  rumble: () => { noise(1.2, { type: 'lowpass', f: 120, gain: 0.5, attack: 0.1 }); },
  roar: () => { tone(70, 1.4, { type: 'sawtooth', f2: 45, gain: 0.18, attack: 0.15, vib: 6 }); noise(1.4, { type: 'bandpass', f: 300, f2: 150, q: 1.5, gain: 0.25, attack: 0.15 }); },
  vent: () => noise(0.8, { type: 'bandpass', f: 500, f2: 250, q: 0.7, gain: 0.15, attack: 0.1 }),
  thunder: () => { noise(2.4, { type: 'lowpass', f: 900, f2: 60, gain: 0.7, attack: 0.02 }); noise(0.25, { type: 'highpass', f: 1800, gain: 0.25 }); tone(48, 2.2, { type: 'sawtooth', f2: 30, gain: 0.12, attack: 0.05 }); },
  wave: () => { noise(3.2, { type: 'lowpass', f: 380, f2: 900, q: 0.4, gain: 0.32, attack: 1.2 }); noise(2.0, { type: 'bandpass', f: 1400, f2: 600, q: 0.6, gain: 0.08, attack: 1.4, at: 1.0 }); },
  glow: () => { [523, 784, 1047, 1568].forEach((f, i) => tone(f, 2.2, { type: 'sine', gain: 0.05, at: i * 0.22, vib: 4, attack: 0.3 })); },
  chime: () => { [784, 988, 1175].forEach((f, i) => tone(f, 1.0, { gain: 0.08, at: i * 0.18, vib: 3 })); },
};
export function sfx(name, o) { if (!ctx || muted) return; try { SFX[name]?.(o); } catch (e) { /* never let sound break the game */ } }

// ---------------------------------------------------------------- ambience beds
function bed(kind) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = ctx.createBiquadFilter(); const g = ctx.createGain(); g.gain.value = 0;
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  if (kind === 'sea') { flt.type = 'lowpass'; flt.frequency.value = 600; lfo.frequency.value = 0.11; lg.gain.value = 380; lfo.connect(lg).connect(flt.frequency); }
  if (kind === 'wind') { flt.type = 'bandpass'; flt.frequency.value = 500; flt.Q.value = 0.8; lfo.frequency.value = 0.07; lg.gain.value = 260; lfo.connect(lg).connect(flt.frequency); }
  if (kind === 'cave') { flt.type = 'lowpass'; flt.frequency.value = 160; lfo.frequency.value = 0.05; lg.gain.value = 40; lfo.connect(lg).connect(flt.frequency); }
  src.connect(flt).connect(g).connect(ambBus); src.start(); lfo.start();
  g.stopAll = () => { src.stop(); lfo.stop(); src.disconnect(); lfo.disconnect(); flt.disconnect(); g.disconnect(); };
  return g;
}
let dripT = 0, birdT = 3;
const quiet = {}; // seconds each bed has sat silent: a silent bed is stopped (no noise generator running for nothing), and started again when wanted
export function ambience(kind, dt, windLevel = 0) {
  if (!ctx) return;
  for (const k of ['sea', 'wind', 'cave']) {
    const want = k === 'wind' ? Math.max(kind === 'wind' ? 0.35 : 0, windLevel * 0.5) : k === kind ? (k === 'sea' ? 0.55 : 0.6) : 0;
    if (!amb[k]) { if (want <= 0.001) continue; amb[k] = bed(k); }
    amb[k].gain.value += (want - amb[k].gain.value) * Math.min(1, dt * 1.5);
    quiet[k] = want <= 0.001 && amb[k].gain.value < 0.002 ? (quiet[k] ?? 0) + dt : 0;
    if (quiet[k] > 4) { try { amb[k].stopAll(); } catch (e) { /* already gone */ } amb[k] = null; quiet[k] = 0; }
  }
  if (kind === 'cave') { dripT -= dt; if (dripT <= 0) { dripT = 0.8 + Math.random() * 2.5; tone(1400 + Math.random() * 900, 0.12, { f2: 600, gain: 0.05 * Math.random() + 0.03, bus: ambBus }); } }
  if (kind !== 'cave') { birdT -= dt; if (birdT <= 0) { birdT = 5 + Math.random() * 9; const f = 2400 + Math.random() * 800; for (let i = 0; i < 3; i++) tone(f + i * 120, 0.08, { gain: 0.025, at: i * 0.11, bus: ambBus }); } }
}

// ---------------------------------------------------------------- a quiet generative melody (five-note scale)
const SCALE = [0, 3, 5, 7, 10]; // minor pentatonic, close to the feel of 제주 민요
let nextNote = 0, phrase = [], root = 220;
export function music(kind, night) {
  if (!ctx || muted || curTrack) return; // the real soundtrack takes over
  const t = ctx.currentTime;
  if (t < nextNote) return;
  root = kind === 'cave' ? 146.8 : 220;
  if (!phrase.length) {
    let deg = 2;
    for (let i = 0; i < 6 + Math.floor(Math.random() * 4); i++) { deg = Math.max(0, Math.min(9, deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)])); phrase.push(Math.random() < 0.18 ? null : deg); }
    nextNote = t + 3 + Math.random() * 4; return; // rests between phrases
  }
  const deg = phrase.shift();
  const dur = [0.6, 0.9, 1.2][Math.floor(Math.random() * 3)] * (kind === 'cave' ? 1.5 : 1);
  if (deg != null) {
    const f = root * Math.pow(2, (SCALE[deg % 5] + 12 * Math.floor(deg / 5)) / 12);
    tone(f, dur * 2.2, { type: 'triangle', gain: night ? 0.10 : 0.13, attack: 0.02, bus: musBus });
    tone(f * 2, dur * 1.2, { type: 'sine', gain: 0.03, attack: 0.02, bus: musBus });
    if (Math.random() < 0.3) tone(root / 2, dur * 3, { type: 'sine', gain: 0.07, attack: 0.1, bus: musBus });
  }
  nextNote = t + dur;
}

// ---------------------------------------------------------------- 배경 음악 (Tanner Helland, CC BY · CREDITS.md)
const tracks = {}; let curTrack = null; let wantTrack = null;
export function playMusic(name, { loop = true, fade = 1.6, volume = 1 } = {}) {
  wantTrack = name;
  if (!ctx) return; // starts on the first key press (unlock)
  if (curTrack && curTrack.name === name) { // the same tune asked again: keep it going (and never leave it silent because it ran out)
    curTrack.el.loop = loop || curTrack.el.loop; if (curTrack.el.ended || curTrack.el.paused) { curTrack.el.currentTime = 0; curTrack.el.play().catch(() => {}); } return; }
  const t = ctx.currentTime;
  if (curTrack) { const old = curTrack; old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => old.el.pause(), fade * 1000 + 100); }
  if (!name) { curTrack = null; return; }
  let tr = tracks[name];
  if (!tr) {
    const el = new Audio(`${import.meta.env.BASE_URL}music/${name}.ogg`); el.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = 0;
    src.connect(g).connect(musBus); tr = tracks[name] = { name, el, g };
  }
  tr.el.loop = loop; tr.el.currentTime = 0; tr.el.play().catch(() => {});
  tr.g.gain.cancelScheduledValues(t); tr.g.gain.setValueAtTime(0, t); tr.g.gain.linearRampToValueAtTime(volume * 2.6, t + fade);
  curTrack = tr;
}
export function musicEnded() { return curTrack && curTrack.el.ended; }
export function resumeMusic() { if (wantTrack && (!curTrack || curTrack.name !== wantTrack)) playMusic(wantTrack); }
