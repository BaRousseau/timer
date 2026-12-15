import * as chime from "./chime.js";

// Minimal always-on-top countdown timer.
// States: idle -> running <-> paused -> ringing -> idle

const appWindow = window.__TAURI__?.window?.getCurrentWindow?.();
const isDesktop = !!appWindow;
document.body.classList.add(isDesktop ? "desktop" : "web");

const pill = document.getElementById("pill");
const input = document.getElementById("minutes");
const display = document.getElementById("display");
const pauseIcon = document.getElementById("pause-icon");
document.getElementById("version").textContent = `v${__APP_VERSION__}`;

let state = "idle";
let endAt = 0;        // wall-clock ms when the timer hits zero (while running)
let remaining = 0;    // ms left (while paused)
let tick = null;
let lastShown = "";
let pinned = true;
let totalMs = 0;      // length of the current timer (for the kids bar)
let pending = null;   // delayed sound after the spoken "C'est fini !"

// ---------- kids mode settings (remembered) ----------

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
let kids = store.get("timer.kids", "0") === "1" || location.hash === "#kids";
const warnOn = { 5: store.get("timer.warn5", "1") === "1", 1: store.get("timer.warn1", "1") === "1" };
let fired = {};       // warnings already given for this run

const WARN_WORDS = { 5: "Plus que 5 minutes !", 1: "Plus qu'une minute !" };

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
  totalMs = minutes * 60_000;
  endAt = Date.now() + totalMs;
  // A warning longer than the timer itself is skipped.
  fired = { 5: totalMs <= 5 * 60_000, 1: totalMs <= 60_000 };
  setState("running");
  lastShown = "";
  show(endAt - Date.now());
  clearInterval(tick);
  tick = setInterval(onTick, 200);
}

function onTick() {
  const left = endAt - Date.now();
  show(left);
  updateKids(left);
  if (left <= 0) { finish(); return; }
  checkWarnings(left);
}

// ---------- kids mode: colour phase, emptying bar, warnings ----------

const barFill = document.getElementById("bar-fill");

function phaseFor(left) {
  if (state === "idle") return "calm";
  if (warnOn[1] && left <= 60_000 && totalMs > 60_000) return "last";
  if (warnOn[5] && left <= 5 * 60_000 && totalMs > 5 * 60_000) return "warn";
  return "calm";
}

function updateKids(left) {
  const phase = phaseFor(left);
  document.body.classList.toggle("phase-warn", phase === "warn");
  document.body.classList.toggle("phase-last", phase === "last");
  barFill.style.width = totalMs ? `${Math.max(0, Math.min(1, left / totalMs)) * 100}%` : "100%";
}

function checkWarnings(left) {
  if (!kids) return;
  // Check the 1-minute one first: after a long background pause only the latest is given.
  for (const w of [1, 5]) {
    if (!fired[w] && left <= w * 60_000) {
      fired[1] = fired[1] || w === 1;
      fired[5] = true;
      if (warnOn[w] && !muted) {
        chime.cue(w === 1 ? 3 : 2);
        clearTimeout(pending);
        pending = setTimeout(() => chime.say(WARN_WORDS[w]), 1100);
      }
      return;
    }
  }
}

function setKids(on) {
  kids = on;
  store.set("timer.kids", on ? "1" : "0");
  document.body.classList.toggle("kids", on);
  document.getElementById("btn-kids").setAttribute("aria-pressed", String(on));
  if (!on) {
    document.body.classList.remove("phase-warn", "phase-last");
    if (location.hash === "#kids") history.replaceState(null, "", location.pathname);
  } else if (state !== "idle") {
    updateKids(state === "paused" ? remaining : endAt - Date.now());
  }
}

function applyWarnChips() {
  for (const chip of document.querySelectorAll(".chip")) {
    chip.setAttribute("aria-pressed", String(warnOn[chip.dataset.w]));
  }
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
  updateKids(0);
  if (muted) return;
  if (kids) {
    clearTimeout(pending);
    chime.say("C'est fini !");
    pending = setTimeout(() => { if (state === "ringing" && !muted) chime.start(); }, 1600);
  } else {
    chime.start();
  }
}

// ---------- sound on / off (remembered between sessions) ----------

let muted = store.get("timer.muted", "0") === "1";
const soundBtn = document.getElementById("btn-sound");

function applyMuted() {
  document.body.classList.toggle("muted", muted);
  soundBtn.setAttribute("aria-label", muted ? "Sound off" : "Sound on");
}

function toggleSound() {
  muted = !muted;
  store.set("timer.muted", muted ? "1" : "0");
  applyMuted();
  if (muted) { clearTimeout(pending); chime.silence(); }
  if (state === "ringing") muted ? chime.stop() : chime.start();
}

function reset() {
  clearInterval(tick);
  clearTimeout(pending);
  chime.stop();
  chime.silence();
  chime.release();
  setState("idle");
  updateKids(0);
  lastShown = "";
  appWindow?.setTitle("Timer");
  if (isDesktop) {   // on a phone, don't pop the keyboard up uninvited
    input.focus();
    input.select();
  }
}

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
document.getElementById("btn-kids").addEventListener("click", () => setKids(!kids));
for (const chip of document.querySelectorAll(".chip")) {
  chip.addEventListener("click", () => {
    const w = chip.dataset.w;
    warnOn[w] = !warnOn[w];
    store.set(`timer.warn${w}`, warnOn[w] ? "1" : "0");
    applyWarnChips();
  });
}
applyWarnChips();
setKids(kids);
document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-reset").addEventListener("click", reset);
document.getElementById("btn-close").addEventListener("click", () => appWindow?.close());

// Keep keyboard focus useful when the window is clicked back into.
window.addEventListener("focus", () => { if (isDesktop && state === "idle") input.focus(); });

setState("idle");
if (isDesktop) input.focus();
