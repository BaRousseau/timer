import { test, expect } from "@playwright/test";

// The clock is simulated (page.clock): minutes pass instantly.
// Sound is spied on, not listened to: every voice file played and every
// oscillator started is written to window.__sound.

const MIN = 60_000;

async function spyOnSound(page) {
  await page.addInitScript(() => {
    window.__sound = [];
    const urlOf = new WeakMap();      // ArrayBuffer -> url
    const voiceOf = new WeakMap();    // AudioBuffer -> file name
    const realFetch = window.fetch;
    window.fetch = async (url, ...rest) => {
      const res = await realFetch(url, ...rest);
      const realAB = res.arrayBuffer.bind(res);
      res.arrayBuffer = async () => { const ab = await realAB(); urlOf.set(ab, String(url)); return ab; };
      return res;
    };
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function (data, ok, fail) {
      const url = urlOf.get(data);
      return decode.call(this, data, (buf) => {
        if (url) { voiceOf.set(buf, url.split("/").pop()); window.__voicesReady = (window.__voicesReady || 0) + 1; }
        ok?.(buf);
      }, fail);
    };
    const srcStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      const v = this.buffer && voiceOf.get(this.buffer);
      window.__sound.push(v ? `voice:${v}` : "pluck");
      return srcStart.apply(this, a);
    };
    const oscStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) {
      window.__sound.push("osc");
      return oscStart.apply(this, a);
    };
  });
}

const sounds = (page) => page.evaluate(() => window.__sound.splice(0));
const voices = (list) => list.filter((s) => s.startsWith("voice:"));
const display = (page) => page.locator("#display");
const pill = (page) => page.locator("#pill");

async function open(page, hash = "") {
  await spyOnSound(page);
  await page.clock.install();
  await page.goto("/" + hash);
}

async function startTimer(page, minutes) {
  await page.fill("#minutes", String(minutes));
  await page.click("#btn-start");
}

// Let the 3 voice files load and decode (real time) before minutes fly by.
// Polled from the test side: in-page polling would wait on the frozen clock.
async function waitForVoices(page) {
  await expect.poll(() => page.evaluate(() => window.__voicesReady || 0)).toBe(3);
}

test("counts down from the minutes typed", async ({ page }) => {
  await open(page);
  await startTimer(page, 3);
  await expect(display(page)).toHaveText("3");
  await expect(pill(page)).toHaveClass("running");
  await page.clock.runFor(59_000);
  await expect(display(page)).toHaveText("3");        // 2:01 left: rounds up to 3
  await page.clock.runFor(2_000);
  await expect(display(page)).toHaveText("2");
});

for (const [min, shown] of [[90, "90"], [60, "60"], [25, "25"], [5, "5"]]) {
  test(`preset ${min} starts at once`, async ({ page }) => {
    await open(page);
    await page.click(`.preset[data-min="${min}"]`);
    await expect(pill(page)).toHaveClass("running");
    await expect(display(page)).toHaveText(shown);
  });
}

test("shows minutes only, no hours, from 60 minutes", async ({ page }) => {
  await open(page);
  await startTimer(page, 90);
  await expect(display(page)).toHaveText("90");
});

test("ignores an empty or zero entry", async ({ page }) => {
  await open(page);
  await startTimer(page, 0);
  await expect(pill(page)).toHaveClass("idle");
});

test("space pauses and resumes, time stands still while paused", async ({ page }) => {
  await open(page);
  await startTimer(page, 3);
  await page.clock.runFor(10_000);
  await page.keyboard.press(" ");
  await expect(pill(page)).toHaveClass("paused");
  await page.clock.runFor(2 * MIN);                   // would reach "1" if time ran on
  await expect(display(page)).toHaveText("3");
  await page.keyboard.press(" ");
  await expect(pill(page)).toHaveClass("running");
  await page.clock.runFor(50_500);                    // 60.5 s counted in all
  await expect(display(page)).toHaveText("2");
});

test("escape resets to idle", async ({ page }) => {
  await open(page);
  await startTimer(page, 2);
  await page.keyboard.press("Escape");
  await expect(pill(page)).toHaveClass("idle");
});

test("plays the chord once at zero, any key dismisses", async ({ page }) => {
  await open(page);
  await startTimer(page, 1);
  await page.clock.runFor(MIN + 500);
  await expect(display(page)).toHaveText("0");
  await expect(pill(page)).toHaveClass("ringing");
  const heard = await sounds(page);
  expect(heard.filter((s) => s === "osc").length).toBeGreaterThan(5);  // the song started
  expect(voices(heard)).toEqual([]);                                   // no voice outside kids mode
  await page.clock.runFor(20_000);
  expect(await sounds(page)).toEqual([]);                              // not repeated
  await expect(pill(page)).toHaveClass("ringing");                     // 0 stays on screen
  await page.keyboard.press("Enter");
  await expect(pill(page)).toHaveClass("idle");
});

test("muted: rings silently", async ({ page }) => {
  await open(page);
  await page.click("#btn-sound");
  await expect(page.locator("body")).toHaveClass(/muted/);
  await startTimer(page, 1);
  await sounds(page);
  await page.clock.runFor(MIN + 3_000);
  await expect(pill(page)).toHaveClass("ringing");
  expect(await sounds(page)).toEqual([]);
});

test("kids mode: colours, warnings at 5 and 1 min, then « C'est fini ! » and the song", async ({ page }) => {
  await open(page, "#kids");
  await expect(page.locator("body")).toHaveClass(/kids/);
  await startTimer(page, 6);
  await waitForVoices(page);
  await sounds(page);

  await page.clock.runFor(61_000 + 1_200);                           // 4:59 left, + cue delay
  await expect(page.locator("body")).toHaveClass(/phase-warn/);
  await expect.poll(async () => voices(await sounds(page))).toEqual(["voice:5min.wav"]);

  await page.clock.runFor(4 * MIN + 1_200);                          // 0:59 left
  await expect(page.locator("body")).toHaveClass(/phase-last/);
  await expect.poll(async () => voices(await sounds(page))).toEqual(["voice:1min.wav"]);

  await page.clock.runFor(56_700);                                   // 303.4 s gone: just past zero
  await expect(pill(page)).toHaveClass("ringing");
  await expect.poll(async () => voices(await sounds(page))).toEqual(["voice:fini.wav"]);
  expect(await page.evaluate(() => window.__sound.includes("osc"))).toBe(false); // song waits for the voice
  await page.clock.runFor(2_500);                                    // song 2.4 s after the voice
  await expect.poll(async () => (await sounds(page)).filter((s) => s === "osc").length).toBeGreaterThan(5);
});

test("kids mode: a warning switched off stays silent and uncoloured", async ({ page }) => {
  await open(page, "#kids");
  await page.click('.chip[data-w="5"]');
  await startTimer(page, 6);
  await waitForVoices(page);
  await sounds(page);
  await page.clock.runFor(2 * MIN);
  await expect(page.locator("body")).not.toHaveClass(/phase-warn/);
  expect(voices(await sounds(page))).toEqual([]);
});

test("kids mode is remembered after a reload", async ({ page }) => {
  await open(page);
  await page.click("#btn-kids");
  await page.reload();
  await expect(page.locator("body")).toHaveClass(/kids/);
});

test("shows the version number", async ({ page }) => {
  await open(page);
  await expect(page.locator("#version")).toHaveText(/^v\d+\.\d+\.\d+$/);
});

test.describe("iPhone: silent keep-alive track", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15" });

  // The track is not in the page: follow it through play() and look at its source.
  async function openSpied(page) {
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () { window.__track = this; return play.call(this); };
    });
    await open(page);
  }
  const trackOn = (page) => page.evaluate(() => !!window.__track?.hasAttribute("src"));
  const setHidden = (page, hidden) => page.evaluate((h) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: h });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: h ? "hidden" : "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

  test("is dropped while the page is hidden, back on return", async ({ page }) => {
    await openSpied(page);
    await startTimer(page, 3);
    expect(await trackOn(page)).toBe(true);
    await setHidden(page, true);
    expect(await trackOn(page)).toBe(false);
    await setHidden(page, false);
    expect(await trackOn(page)).toBe(true);
  });

  test("stays off if the timer ends while hidden", async ({ page }) => {
    await openSpied(page);
    await startTimer(page, 1);
    await setHidden(page, true);
    await page.clock.runFor(MIN + 500);
    await expect(pill(page)).toHaveClass("ringing");
    expect(await trackOn(page)).toBe(false);
  });

  test("is dropped once the end sound has played", async ({ page }) => {
    await openSpied(page);
    await startTimer(page, 1);
    await page.clock.runFor(MIN + 500);
    expect(await trackOn(page)).toBe(true);           // still needed for the sound
    await page.clock.runFor(7_000);
    await expect(pill(page)).toHaveClass("ringing");
    expect(await trackOn(page)).toBe(false);
  });
});
