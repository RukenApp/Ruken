import { VERSIONS } from "../../../cloudflare/encoder/ladder.ts";

interface SizeInput {
  sizes: readonly number[];
  boxShortPx: number;
  pixelRatio: number;
  saveData: boolean;
  best?: boolean;
  kbps: number | null;
}

function smallest(sizes: readonly number[]) {
  if (!sizes.length) throw new RangeError("Missing clip ladder");
  return sizes[0]!;
}

/** A clip as narrow as a phone looks the same from 720 as from a file almost twice as big, which is that much more of someone's mobile data. */
const PHONE = { px: 480, most: 720 };

/** Call once per player. Later measurements apply to future clips only. */
export function pickSize({ sizes, boxShortPx, pixelRatio, saveData, best, kbps }: SizeInput): number {
  const floor = smallest(sizes);
  const target = boxShortPx * Math.min(pixelRatio, 2);
  const most = boxShortPx <= PHONE.px && !best ? PHONE.most : Infinity;
  const need = Math.min(sizes.find(size => size >= target) ?? sizes.at(-1)!, most);
  const ceiling = saveData
    ? 240
    : best
      ? 1080
      : kbps === null
        ? 480
        : (VERSIONS.findLast(v => v.videoKbps + v.audioKbps <= 0.7 * kbps)?.short ?? floor);
  return sizes.findLast(size => size <= Math.min(need, ceiling)) ?? floor;
}

export function nextSmallerSize(sizes: readonly number[], current: number): number {
  return sizes.findLast(size => size < current) ?? smallest(sizes);
}

type Download = Pick<PerformanceResourceTiming, "transferSize" | "encodedBodySize" | "duration">;

/** Feed completed same-origin clip entries here. Ignore cache hits and WebKit's two-byte probe. */
export function createClipRate() {
  let kbps: number | null = null;
  return {
    read: () => kbps,
    record({ transferSize, encodedBodySize, duration }: Download) {
      if (transferSize <= 0 || encodedBodySize <= 2 || duration <= 0) return;
      const sample = (encodedBodySize * 8) / duration;
      kbps = kbps === null ? sample : (kbps + sample) / 2;
    },
  };
}

/** For a small file: only the time its bytes took. The wait before the first byte would count as a slow connection. */
export const bodyOnly = ({
  transferSize,
  encodedBodySize,
  responseStart,
  responseEnd,
}: PerformanceResourceTiming): Download => ({ transferSize, encodedBodySize, duration: responseEnd - responseStart });

export const clipRate = createClipRate();
