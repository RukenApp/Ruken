import { vi as bun } from "bun:test";

// Bun advances timers synchronously. Let pending service promises schedule their timers first.
export const vi = {
  useFakeTimers: bun.useFakeTimers,
  useRealTimers: bun.useRealTimers,
  async advanceTimersByTimeAsync(ms: number) {
    await new Promise<void>((resolve) => setImmediate(resolve));
    bun.advanceTimersByTime(ms);
  },
};
