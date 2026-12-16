// Pure timer rules, no DOM and no clock: easy to unit-test (tests/unit).

const MIN = 60_000;

// "12" -> 12 ; "", "0", "abc" -> null
export function parseMinutes(text) {
  const n = parseInt(text, 10);
  return n > 0 ? n : null;
}

// Keep only digits, at most 3 of them (999 minutes).
export function cleanInput(text) {
  return text.replace(/\D/g, "").slice(0, 3);
}

// ms left -> "MM:SS", or "H:MM:SS" from one hour. Rounds up, so 00:00 only shows at the end.
export function format(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// Kids-mode colour: "calm", "warn" (5 min) or "last" (1 min).
// A warning that is switched off, or longer than the timer itself, never colours.
export function phaseFor({ idle, left, totalMs, warnOn }) {
  if (idle) return "calm";
  if (warnOn[1] && left <= MIN && totalMs > MIN) return "last";
  if (warnOn[5] && left <= 5 * MIN && totalMs > 5 * MIN) return "warn";
  return "calm";
}

// Warnings already "spent" when a timer starts: those not shorter than the timer.
export function initialFired(totalMs) {
  return { 5: totalMs <= 5 * MIN, 1: totalMs <= MIN };
}

// Which warning (5 or 1) is due now, if any, and the updated "fired" record.
// After a long pause in the background only the latest one is given.
export function dueWarning(left, fired) {
  for (const w of [1, 5]) {
    if (!fired[w] && left <= w * MIN) {
      return { warning: w, fired: { 1: fired[1] || w === 1, 5: true } };
    }
  }
  return { warning: null, fired };
}
