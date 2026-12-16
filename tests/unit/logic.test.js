import { describe, it, expect } from "vitest";
import { parseMinutes, cleanInput, format, phaseFor, initialFired, dueWarning } from "../../src/logic.js";

const MIN = 60_000;
const both = { 5: true, 1: true };

describe("parseMinutes", () => {
  it("reads whole minutes", () => {
    expect(parseMinutes("12")).toBe(12);
    expect(parseMinutes("007")).toBe(7);
  });
  it("refuses empty, zero and junk", () => {
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes("0")).toBeNull();
    expect(parseMinutes("abc")).toBeNull();
  });
});

describe("cleanInput", () => {
  it("keeps at most 3 digits", () => {
    expect(cleanInput("1a2-3 4")).toBe("123");
    expect(cleanInput("2,5")).toBe("25");
  });
});

describe("format", () => {
  it("shows MM:SS under an hour", () => {
    expect(format(25 * MIN)).toBe("25:00");
    expect(format(59 * MIN + 59_000)).toBe("59:59");
  });
  it("shows H:MM:SS from an hour", () => {
    expect(format(60 * MIN)).toBe("1:00:00");
    expect(format(90 * MIN + 5_000)).toBe("1:30:05");
  });
  it("rounds up, so 00:00 only at the very end", () => {
    expect(format(100)).toBe("00:01");
    expect(format(59_001)).toBe("01:00");
    expect(format(0)).toBe("00:00");
  });
  it("never shows negative time", () => {
    expect(format(-5_000)).toBe("00:00");
  });
});

describe("phaseFor (kids colours)", () => {
  const at = (left, totalMs = 10 * MIN, warnOn = both, idle = false) =>
    phaseFor({ idle, left, totalMs, warnOn });

  it("is calm while idle", () => expect(at(30_000, 10 * MIN, both, true)).toBe("calm"));
  it("is calm above 5 minutes", () => expect(at(5 * MIN + 1)).toBe("calm"));
  it("turns warn at 5 minutes", () => expect(at(5 * MIN)).toBe("warn"));
  it("turns last at 1 minute", () => expect(at(MIN)).toBe("last"));
  it("skips a warning that is switched off", () => {
    expect(at(4 * MIN, 10 * MIN, { 5: false, 1: true })).toBe("calm");
    expect(at(30_000, 10 * MIN, { 5: true, 1: false })).toBe("warn");
  });
  it("skips a warning not shorter than the timer", () => {
    expect(at(4 * MIN, 5 * MIN)).toBe("calm");      // 5-min timer: no orange
    expect(at(30_000, 1 * MIN)).toBe("calm");       // 1-min timer: no coral
    expect(at(30_000, 3 * MIN)).toBe("last");       // 3-min timer: coral only
  });
});

describe("initialFired", () => {
  it("spends warnings not shorter than the timer", () => {
    expect(initialFired(1 * MIN)).toEqual({ 5: true, 1: true });
    expect(initialFired(3 * MIN)).toEqual({ 5: true, 1: false });
    expect(initialFired(6 * MIN)).toEqual({ 5: false, 1: false });
  });
});

describe("dueWarning", () => {
  it("gives nothing before 5 minutes", () => {
    expect(dueWarning(5 * MIN + 1, initialFired(10 * MIN)).warning).toBeNull();
  });
  it("gives each warning once, in order", () => {
    let fired = initialFired(10 * MIN);
    let r = dueWarning(5 * MIN, fired);
    expect(r.warning).toBe(5);
    fired = r.fired;
    expect(dueWarning(4 * MIN, fired).warning).toBeNull();
    r = dueWarning(MIN, fired);
    expect(r.warning).toBe(1);
    expect(dueWarning(10_000, r.fired).warning).toBeNull();
  });
  it("gives only the latest after a long background pause", () => {
    const r = dueWarning(30_000, initialFired(10 * MIN));
    expect(r.warning).toBe(1);
    expect(dueWarning(20_000, r.fired).warning).toBeNull(); // the 5-min one is not replayed
  });
  it("does not mutate its input", () => {
    const fired = initialFired(10 * MIN);
    dueWarning(MIN, fired);
    expect(fired).toEqual({ 5: false, 1: false });
  });
});
