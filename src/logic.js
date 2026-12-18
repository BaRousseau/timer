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

// ms left -> whole minutes only ("90", "25", "1"), no hours or seconds.
// Rounds up: "1" through the last minute, "0" only at the end.
export function format(ms) {
  return String(Math.max(0, Math.ceil(ms / 60_000)));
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
