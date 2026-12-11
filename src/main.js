// Minimal always-on-top countdown timer.
// States: idle -> running <-> paused -> ringing -> idle

const appWindow = window.__TAURI__?.window?.getCurrentWindow?.();
const isDesktop = !!appWindow;
document.body.classList.add(isDesktop ? "desktop" : "web");

const pill = document.getElementById("pill");
const input = document.getElementById("minutes");
const display = document.getElementById("display");
const pauseIcon = document.getElementById("pause-icon");

let state = "idle";
let endAt = 0;        // wall-clock ms when the timer hits zero (while running)
let remaining = 0;    // ms left (while paused)
let tick = null;
let lastShown = "";
let pinned = true;

// ---------- formatting ----------

function format(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function show(ms) {
  const text = format(ms);
  if (text === lastShown) return;
  lastShown = text;
  display.textContent = text;
  display.classList.toggle("long", text.length > 5);
  // On Windows the taskbar tooltip shows the window title.
  appWindow?.setTitle(state === "idle" ? "Timer" : `${text} · Timer`);
}

// ---------- state ----------

function setState(next) {
  state = next;
  pill.className = next;
  pauseIcon.setAttribute("d", next === "paused" ? "M5 3l8 5-8 5z" : "M5 3v10M11 3v10");
  wakeLock.sync();
}

// ---------- phone: keep the screen awake while counting or ringing ----------

const wakeLock = (() => {
  let lock = null;
  const wanted = () => !isDesktop && (state === "running" || state === "ringing");

  async function sync() {
    if (!("wakeLock" in navigator)) return;
    try {
      if (wanted() && !lock) {
        lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => { lock = null; });
      } else if (!wanted() && lock) {
        await lock.release();
        lock = null;
      }
    } catch { /* denied or not visible: nothing to do */ }
  }

  // The browser drops the lock when the page is hidden; take it back on return.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      sync();
      if (state === "running") onTick(); // catch up immediately
    }
  });

  return { sync };
})();

function start() {
  const minutes = parseInt(input.value, 10);
  if (!minutes || minutes <= 0) return;
  chime.unlock(); // a user gesture is the right moment to wake the audio engine
  endAt = Date.now() + minutes * 60_000;
  setState("running");
  lastShown = "";
  show(endAt - Date.now());
  clearInterval(tick);
  tick = setInterval(onTick, 200);
}

function onTick() {
  const left = endAt - Date.now();
  show(left);
  if (left <= 0) finish();
}

function togglePause() {
  if (state === "running") {
    clearInterval(tick);
    remaining = endAt - Date.now();
    setState("paused");
  } else if (state === "paused") {
    endAt = Date.now() + remaining;
    setState("running");
    tick = setInterval(onTick, 200);
  }
}

function finish() {
  clearInterval(tick);
  setState("ringing");
  show(0);
  if (!muted) chime.start();
}

// ---------- sound on / off (remembered between sessions) ----------

let muted = localStorage.getItem("timer.muted") === "1";
const soundBtn = document.getElementById("btn-sound");

function applyMuted() {
  document.body.classList.toggle("muted", muted);
  soundBtn.setAttribute("aria-label", muted ? "Sound off" : "Sound on");
}

function toggleSound() {
  muted = !muted;
  localStorage.setItem("timer.muted", muted ? "1" : "0");
  applyMuted();
  if (state === "ringing") muted ? chime.stop() : chime.start();
}

function reset() {
  clearInterval(tick);
  chime.stop();
  setState("idle");
  lastShown = "";
  appWindow?.setTitle("Timer");
  if (isDesktop) {   // on a phone, don't pop the keyboard up uninvited
    input.focus();
    input.select();
  }
}

// ---------- end song: soft generated chimes ----------

const chime = (() => {
  let ctx = null;
  let ring = null;   // gain node for the current ringing session
  let loop = null;

  // C-major pentatonic phrase that resolves on a soft chord.
  const N = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5, D6: 1174.66, E6: 1318.51 };
  const phrase = [
    [N.E5, 0.00, 2.2, 0.45],
    [N.G5, 0.32, 2.2, 0.40],
    [N.C6, 0.64, 2.4, 0.42],
    [N.A5, 1.10, 2.2, 0.36],
    [N.D6, 1.45, 2.2, 0.30],
    [N.C5, 2.10, 4.0, 0.34],
    [N.E5, 2.12, 4.0, 0.28],
    [N.G5, 2.14, 4.0, 0.26],
    [N.E6, 2.16, 3.6, 0.12],
  ];
  const PHRASE_GAP_MS = 6500;

  function unlock() {
    // iOS 17+: behave like a media player, so the chime plays even with the
    // silent switch on (at media volume). Must be set before audio starts.
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  }

  function bell(out, freq, t, dur, vol) {
    // A few soft partials give a glassy, bell-like tone.
    const partials = [[1, 1], [2, 0.28], [3.01, 0.1], [4.2, 0.04]];
    for (const [ratio, amp] of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * ratio;
      const d = dur / Math.sqrt(ratio); // higher partials fade sooner
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + d + 0.05);
    }
  }

  function playPhrase() {
    const t0 = ctx.currentTime + 0.05;
    for (const [f, at, dur, vol] of phrase) bell(ring, f, t0 + at, dur, vol);
  }

  function start() {
    unlock();
    stop();
    ring = ctx.createGain();
    ring.gain.value = 0.32;

    // Gentle echo for a sense of space.
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.27;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2400;

    ring.connect(ctx.destination);
    ring.connect(delay);
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(ctx.destination);

    playPhrase();
    loop = setInterval(playPhrase, PHRASE_GAP_MS);
  }

  function stop() {
    clearInterval(loop);
    loop = null;
    if (ring && ctx) {
      const g = ring;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      setTimeout(() => g.disconnect(), 600);
    }
    ring = null;
  }

  return { unlock, start, stop };
})();

// ---------- input ----------

input.addEventListener("input", () => {
  input.value = input.value.replace(/\D/g, "").slice(0, 3);
});

// ---------- keyboard ----------

document.addEventListener("keydown", (e) => {
  if (state === "ringing") {
    e.preventDefault();
    reset();
    return;
  }
  if (state === "idle") {
    if (e.key === "Enter") start();
    else if (e.key === "Escape") appWindow?.close();
    return;
  }
  // running / paused
  if (e.key === " ") {
    e.preventDefault();
    togglePause();
  } else if (e.key === "Escape") {
    reset();
  }
});

// ---------- desktop mouse: drag, double-click to (un)pin, click to dismiss ----------

const isControl = (el) => el.closest("button") || el === input;

if (isDesktop) {
  pill.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || isControl(e.target)) return;
    if (state === "ringing") {
      reset();
      return;
    }
    if (e.detail === 2) {
      pinned = !pinned;
      appWindow.setAlwaysOnTop(pinned);
      document.body.classList.toggle("unpinned", !pinned);
      return;
    }
    appWindow.startDragging();
  });
}

// ---------- web / phone: tap to pause, long-press to reset, tap to dismiss ----------

if (!isDesktop) {
  const LONG_PRESS_MS = 600;
  let pressTimer = null;
  let longPressed = false;
  let startX = 0, startY = 0;

  pill.addEventListener("pointerdown", (e) => {
    if (isControl(e.target)) return;
    longPressed = false;
    startX = e.clientX; startY = e.clientY;
    clearTimeout(pressTimer);
    if (state === "running" || state === "paused") {
      pressTimer = setTimeout(() => {
        longPressed = true;
        navigator.vibrate?.(30);
        reset();
      }, LONG_PRESS_MS);
    }
  });

  pill.addEventListener("pointermove", (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 12) clearTimeout(pressTimer);
  });

  pill.addEventListener("pointerup", (e) => {
    clearTimeout(pressTimer);
    if (longPressed || isControl(e.target)) return;
    if (state === "ringing") reset();
    else if (state === "running" || state === "paused") togglePause();
  });

  pill.addEventListener("pointercancel", () => clearTimeout(pressTimer));
  pill.addEventListener("contextmenu", (e) => e.preventDefault());
}

document.getElementById("btn-start").addEventListener("click", start);
soundBtn.addEventListener("click", toggleSound);
applyMuted();
document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-reset").addEventListener("click", reset);
document.getElementById("btn-close").addEventListener("click", () => appWindow?.close());

// Keep keyboard focus useful when the window is clicked back into.
window.addEventListener("focus", () => { if (isDesktop && state === "idle") input.focus(); });

setState("idle");
if (isDesktop) input.focus();
