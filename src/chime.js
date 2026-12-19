// End sound: "soft Rhodes", two warm electric-piano notes rising a major third,
// with a gentle tremolo, played once. Tuned on 417 Hz: the notes are 208.5 Hz and
// 262.7 Hz. The kids-mode cue uses a lute pluck in the same key.
// Everything is generated: no audio files.

const TONIC_HZ = 417 / 2;
const D4_HZ = 440 * Math.pow(2, (62 - 69) / 12);
const TUNE = TONIC_HZ / D4_HZ;                 // the music is written in D, then shifted
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12) * TUNE;

const VOLUME = 0.9;

let ctx = null;
let master = null;   // per ringing session, faded out on stop
let reverb = null;

// ---------- building blocks ----------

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

// ---------- the end sound: soft Rhodes ----------

// One electric-piano note: sine partials, felt-soft attack, low-passed,
// a slow tremolo and an extra send into the room.
function rhodesNote(dest, { f, t, pan = 0, vol = .22 }) {
  const PARTS = [[1, 1, 2.2], [2, .18, 1], [7, .03, .25]];   // [ratio, level, decay s]
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1400; lp.Q.value = .3;
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  const out = ctx.createGain(); out.gain.value = .75;
  lp.connect(p).connect(out); out.connect(dest);
  const wet = ctx.createGain(); wet.gain.value = .5; out.connect(wet).connect(reverb);
  const trem = ctx.createOscillator(), depth = ctx.createGain();
  trem.frequency.value = 4.5; depth.gain.value = .25;
  trem.connect(depth).connect(out.gain); trem.start(t); trem.stop(t + 3);
  for (const [ratio, amp, decay] of PARTS) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f * ratio;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * amp, t + .012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(lp); o.start(t); o.stop(t + decay + .05);
  }
}

function playEnd(b, t0) {
  const note = (semis) => 417 * Math.pow(2, semis / 12);
  rhodesNote(b, { f: note(-12), t: t0, pan: -.15 });        // 208.5 Hz
  rhodesNote(b, { f: note(-8), t: t0 + .28, pan: .15 });     // a major third up
}

// ---------- iPhone: play through the silent switch ----------
// Two layers: the audioSession "playback" type (iOS 17+), and the long-standing
// fallback of a looping silent <audio> track, which puts the page in the media
// category so Web Audio ignores the silent switch too.

const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
let keepAlive = null;
let held = false;         // a timer needs the track (it may still be off: page hidden)
let releaseTimer = null;
const END_SOUND_MS = 6000; // the end sound and its reverb, with some margin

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
  held = true;
  clearTimeout(releaseTimer);
  if (!document.hidden) playKeepAlive();
}

let silentUrl = null;

function playKeepAlive() {
  if (!keepAlive) {
    silentUrl = silentWavUrl();
    keepAlive = new Audio();
    keepAlive.loop = true;
    keepAlive.setAttribute("playsinline", "");
  }
  if (!keepAlive.hasAttribute("src")) keepAlive.src = silentUrl;
  keepAlive.play().catch(() => { /* not in a gesture: try again next time */ });
}

// Pausing is not enough: a paused track can stay on the lock screen. Unload it.
function dropKeepAlive() {
  if (!keepAlive?.hasAttribute("src")) return;
  keepAlive.pause();
  keepAlive.removeAttribute("src");
  keepAlive.load();
}

// Locked phone or other app in front: without this, the lock screen shows a
// "Timer" player looping on 0 s. The track comes back with the page.
if (isIOS) {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) dropKeepAlive();
    else if (held) unlock();
  });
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
  // Not only "suspended": iOS also has "interrupted", after a lock or a call.
  if (ctx.state !== "running") ctx.resume().catch(() => { /* next gesture */ });
  holdMediaSession();
  loadVoices();
}

// Let go of the silent keep-alive track when no more sound is expected.
export function release() {
  held = false;
  clearTimeout(releaseTimer);
  dropKeepAlive();
}

export function start() {
  unlock();
  stop();
  const b = ctx.createGain();
  b.gain.value = VOLUME;
  b.connect(ctx.destination);
  b.connect(reverb);
  master = b;
  playEnd(b, ctx.currentTime + 0.08);     // once: a gentle signal, not an alarm
  releaseTimer = setTimeout(release, END_SOUND_MS);
}

export function stop() {
  if (master && ctx) {
    const b = master;
    b.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    setTimeout(() => b.disconnect(), 1500);
  }
  master = null;
}
