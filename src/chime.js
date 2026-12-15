// End sound: "Fireside, hybrid", tuned so the home note is 208.5 Hz (417 Hz one octave down).
// Soft lute (Karplus-Strong) doubled by a quiet synth echo, over a wide supersaw pad,
// a warm bass and two round kicks. Everything is generated: no audio files.

const TONIC_HZ = 417 / 2;
const D4_HZ = 440 * Math.pow(2, (62 - 69) / 12);
const TUNE = TONIC_HZ / D4_HZ;                 // the music is written in D, then shifted
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12) * TUNE;

const WEIGHT = { bass: 0.38, kick: 0.4 };     // 1 = the original, heavier F1
const VOLUME = 0.9;
const LOOP_MS = 10500;

const MELODY = [[62, 0], [65, .45], [69, .9], [67, 1.35], [65, 1.8], [64, 2.25], [62, 2.7], [69, 3.3]];
const STRUM = [50, 57, 62, 65, 69, 74];

let ctx = null;
let master = null;   // per ringing session, faded out on stop
let reverb = null;
let loop = null;

// ---------- building blocks ----------

function tone(dest, { f, t, dur, vol, type = "sine", attack = 0.008, detune = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t); o.stop(t + dur + 0.05);
}

// Plucked string (Karplus-Strong)
const pluckCache = new Map();
function pluckBuffer(f, dur, bright, decay) {
  const key = [f, dur, bright, decay].join();
  if (pluckCache.has(key)) return pluckCache.get(key);
  const sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  const passes = Math.round((1 - bright) * 6);
  for (let p = 0; p < passes; p++)
    for (let i = 0; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[(i + 1) % N]);
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const cur = ring[idx], next = ring[(idx + 1) % N];
    ring[idx] = decay * 0.5 * (cur + next);
    d[i] = cur;
    idx = (idx + 1) % N;
  }
  const fade = Math.floor(sr * 0.05);
  for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
  pluckCache.set(key, buf);
  return buf;
}

function softPluck(dest, { n, t, vol = .3, dur = 2.5, bright = .5, decay = .996, pan = 0, lp = 1800 }) {
  const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = lp; filter.Q.value = 0.5;
  src.buffer = pluckBuffer(hz(n), dur, bright, decay);
  g.gain.value = vol; p.pan.value = pan;
  src.connect(g).connect(p).connect(filter).connect(dest);
  src.start(t);
}

let satCurve = null;
function warmSub(dest, { n, t, dur, vol = .3, attack = .8 }) {
  if (!satCurve) {
    satCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; satCurve[i] = Math.tanh(x * 2.2) / Math.tanh(2.2); }
  }
  const o = ctx.createOscillator(), g = ctx.createGain(), ws = ctx.createWaveShaper(), lp = ctx.createBiquadFilter();
  o.type = "sine"; o.frequency.value = hz(n);
  ws.curve = satCurve; ws.oversample = "4x";
  lp.type = "lowpass"; lp.frequency.value = 380;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, t + dur * .6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(ws).connect(lp).connect(g).connect(dest);
  o.start(t); o.stop(t + dur + .05);
}

function superPad(dest, { notes, t, dur, vol = .22, open = 2600, attack = 1.6 }) {
  const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 160;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = .5;
  lp.frequency.setValueAtTime(400, t);
  lp.frequency.exponentialRampToValueAtTime(open, t + attack + 1);
  lp.frequency.exponentialRampToValueAtTime(700, t + dur);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(vol, t + attack);
  env.gain.setValueAtTime(vol, t + dur * .55);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  env.connect(hp).connect(lp).connect(dest);
  for (const n of notes) for (const [dt, pan] of [[-14, -.5], [-5, -.15], [5, .15], [14, .5]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = dt;
    g.gain.value = .055; p.pan.value = pan;
    o.connect(g).connect(p).connect(env);
    o.start(t); o.stop(t + dur + .1);
  }
}

function synthPluck(dest, { n, t, vol = .2, dur = 1.6, cut = 900, pan = 0 }) {
  const lp = ctx.createBiquadFilter(), env = ctx.createGain(), p = ctx.createStereoPanner();
  lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(cut * 4.5, t);
  lp.frequency.exponentialRampToValueAtTime(cut, t + .35);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(vol, t + .006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  p.pan.value = pan;
  lp.connect(env).connect(p).connect(dest);
  for (const dt of [-8, 8]) {
    const o = ctx.createOscillator(); o.type = "sawtooth";
    o.frequency.value = hz(n); o.detune.value = dt;
    o.connect(lp); o.start(t); o.stop(t + dur + .05);
  }
  const s = ctx.createOscillator(), sg = ctx.createGain();
  s.type = "sine"; s.frequency.value = hz(n); sg.gain.value = .6;
  s.connect(sg).connect(env); s.start(t); s.stop(t + dur + .05);
}

function softKick(dest, { t, vol = .55 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(120, t);
  o.frequency.exponentialRampToValueAtTime(42, t + .14);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + .008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + .55);
  o.connect(g).connect(dest); o.start(t); o.stop(t + .6);
}

// Soft ping-pong echo, darkened so repeats stay smooth. Returns the input to send into.
function echo(dest, time = .34, fb = .32) {
  const inp = ctx.createGain(), merger = ctx.createChannelMerger(2);
  const dl = ctx.createDelay(2), dr = ctx.createDelay(2);
  dl.delayTime.value = time; dr.delayTime.value = time;
  const f = ctx.createGain(); f.gain.value = fb;
  const dark = ctx.createBiquadFilter(); dark.type = "lowpass"; dark.frequency.value = 2200;
  const wet = ctx.createGain(); wet.gain.value = .35;
  inp.connect(dark).connect(dl);
  dl.connect(dr); dr.connect(f).connect(dl);
  dl.connect(merger, 0, 0); dr.connect(merger, 0, 1);
  merger.connect(wet).connect(dest);
  const send = ctx.createGain();
  send.connect(dest); send.connect(inp);
  return send;
}

function makeReverb() {
  const r = ctx.createConvolver();
  const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  r.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.38;
  r.connect(wet).connect(ctx.destination);
  return r;
}

// ---------- the piece ----------

function playPiece(b, t0) {
  const fx = echo(b);
  superPad(b, { notes: [50, 53, 57, 60, 64], t: t0, dur: 9.2, vol: .2, open: 2400 + (1 - WEIGHT.bass) * 800 });
  warmSub(b, { n: 38, t: t0, dur: 9.2, vol: .3 * WEIGHT.bass, attack: 1.2 });
  softKick(b, { t: t0 + .9, vol: .45 * WEIGHT.kick });
  MELODY.forEach(([n, at]) => {
    softPluck(b, { n, t: t0 + .9 + at, vol: .36, dur: 3, bright: .55, decay: .997, pan: .1, lp: 3800 });
    synthPluck(fx, { n: n + 12, t: t0 + .9 + at, vol: .07, dur: 1.2, cut: 1400, pan: -.2 });
  });
  softKick(b, { t: t0 + 5, vol: .55 * WEIGHT.kick });
  STRUM.forEach((n, i) =>
    softPluck(b, { n, t: t0 + 5 + i * .085, vol: .3, dur: 4.5, bright: .5, decay: .998, pan: -.25 + i * .1, lp: 3200 }));
}

// ---------- iPhone: play through the silent switch ----------
// Two layers: the audioSession "playback" type (iOS 17+), and the long-standing
// fallback of a looping silent <audio> track, which puts the page in the media
// category so Web Audio ignores the silent switch too.

const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let keepAlive = null;

function silentWavUrl() {
  const sr = 8000, n = sr / 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function holdMediaSession() {
  if (!isIOS) return;
  if (!keepAlive) {
    keepAlive = new Audio(silentWavUrl());
    keepAlive.loop = true;
    keepAlive.setAttribute("playsinline", "");
  }
  keepAlive.play().catch(() => { /* not in a gesture: try again next time */ });
}

// ---------- spoken words (kids mode) ----------
// Pre-recorded phrases, played through Web Audio like the song, so they follow the
// same rules (on iPhone: they play in silent mode too). The device's own speech
// voice is not used: on iOS it obeys the silent switch and can mute Web Audio.

const VOICE_FILES = { "5": "voice/5min.wav", "1": "voice/1min.wav", end: "voice/fini.wav" };
const voiceBuffers = {};
let voiceLoading = null;
let voiceSource = null;

function loadVoices() {
  if (voiceLoading) return voiceLoading;
  voiceLoading = Promise.all(Object.entries(VOICE_FILES).map(async ([key, url]) => {
    try {
      const res = await fetch(url);
      const data = await res.arrayBuffer();
      voiceBuffers[key] = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
    } catch { /* missing file: that phrase stays silent */ }
  }));
  return voiceLoading;
}

// key: "5", "1" or "end"
export async function say(key) {
  unlock();
  await loadVoices();
  const buf = voiceBuffers[key];
  if (!buf) return;
  silence();
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf;
  g.gain.value = 1.4;
  src.connect(g);
  g.connect(ctx.destination);
  const wet = ctx.createGain(); wet.gain.value = 0.25;   // a touch of room, same as the music
  g.connect(wet).connect(reverb);
  src.start();
  voiceSource = src;
}

export function silence() {
  try { voiceSource?.stop(); } catch { /* already ended */ }
  voiceSource = null;
}

// A short lute cue: 2 notes for "5 minutes", 3 notes for "1 minute".
export function cue(count) {
  unlock();
  const b = ctx.createGain();
  b.gain.value = VOLUME;
  b.connect(ctx.destination);
  b.connect(reverb);
  const notes = count >= 3 ? [74, 77, 81] : [74, 81];
  const t0 = ctx.currentTime + 0.05;
  notes.forEach((n, i) =>
    softPluck(b, { n, t: t0 + i * 0.32, vol: .5, dur: 2.6, bright: .55, decay: .997, pan: 0, lp: 3600 }));
  setTimeout(() => b.disconnect(), 4000);
}

// ---------- public API ----------

export function unlock() {
  // iOS 17+: behave like a media player, so it plays with the silent switch on (media volume).
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ignore */ }
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    reverb = makeReverb();
  }
  if (ctx.state === "suspended") ctx.resume();
  holdMediaSession();
  loadVoices();
}

// Let go of the silent keep-alive track when the timer is back to idle.
export function release() {
  keepAlive?.pause();
}

export function start() {
  unlock();
  stop();
  const b = ctx.createGain();
  b.gain.value = VOLUME;
  b.connect(ctx.destination);
  b.connect(reverb);
  master = b;
  const play = () => playPiece(b, ctx.currentTime + 0.08);
  play();
  loop = setInterval(play, LOOP_MS);
}

export function stop() {
  clearInterval(loop);
  loop = null;
  if (master && ctx) {
    const b = master;
    b.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => b.disconnect(), 1500);
  }
  master = null;
}
