import { expect, it } from "bun:test";
import { bodyOnly, createClipRate, nextSmallerSize, pickSize } from "../../../src/lib/files/pick-size.ts";

const sizes = [240, 360, 480, 720, 1080];
const base = { sizes, boxShortPx: 820, pixelRatio: 2, kbps: 10000, saveData: false };
it.each([
  [base, 1080],
  [{ ...base, best: true, kbps: 0 }, 1080],
  [{ ...base, best: true, boxShortPx: 200, kbps: null }, 480],
  [{ ...base, best: true, sizes: [240, 1080, 1440], kbps: null }, 1080],
  [{ ...base, boxShortPx: 360, pixelRatio: 3 }, 720],
  [{ ...base, boxShortPx: 390, pixelRatio: 3 }, 720],
  [{ ...base, boxShortPx: 430, pixelRatio: 3, best: true }, 1080],
  [{ ...base, boxShortPx: 390, pixelRatio: 3, sizes: [360, 1080] }, 360],
  [{ ...base, boxShortPx: 241, pixelRatio: 1 }, 360],
  [{ ...base, boxShortPx: 100 }, 240],
  [{ ...base, kbps: null }, 480],
  [{ ...base, kbps: 0 }, 240],
  [{ ...base, kbps: 1500 }, 360],
  [{ ...base, kbps: 1600 }, 480],
  [{ ...base, kbps: 4000 }, 720],
  [{ ...base, saveData: true }, 240],
  [{ ...base, sizes: [240, 360] }, 360],
  [{ ...base, sizes: [240, 720], kbps: null }, 240],
  [{ ...base, sizes: [360], saveData: true }, 360],
] as const)("picks from %j", (input, expected) => expect(pickSize(input)).toBe(expected));

it("steps down one available size per retry", () => {
  expect(nextSmallerSize([240, 480], 480)).toBe(240);
  expect(nextSmallerSize(sizes, 240)).toBe(240);
});

it("smooths completed downloads only in this tab", () => {
  const rate = createClipRate();
  const file = { transferSize: 10100, encodedBodySize: 10000, duration: 80 };
  rate.record({ ...file, transferSize: 0 });
  rate.record({ ...file, encodedBodySize: 2 });
  rate.record({ ...file, duration: 0 });
  expect(rate.read()).toBeNull();
  rate.record(file);
  expect(rate.read()).toBe(1000);
  rate.record({ ...file, duration: 40 });
  expect(rate.read()).toBe(1500);
  expect(createClipRate().read()).toBeNull();
});

it("judges a small file by its bytes, not by the wait before them", () => {
  const poster = (responseStart: number, responseEnd: number) => {
    const rate = createClipRate();
    rate.record(
      bodyOnly({
        transferSize: 87418,
        encodedBodySize: 87118,
        startTime: 0,
        duration: responseEnd,
        responseStart,
        responseEnd,
      } as PerformanceResourceTiming),
    );
    return pickSize({ ...base, boxShortPx: 360, kbps: rate.read() });
  };
  expect(poster(290, 330)).toBe(720);
  expect(poster(150, 800)).toBe(360);
});
