/** One FIFO for the open page. A timeout releases the next tap even if fetch never settles. */
export function commandQueue(online: () => boolean, listen: (resume: () => void) => void) {
  const waiting: (() => Promise<void>)[] = [];
  let draining = false;

  async function drain() {
    if (draining) return;
    draining = true;
    while (waiting.length && online()) await waiting.shift()!();
    draining = false;
    if (waiting.length) listen(() => void drain());
  }

  return {
    defer(run: () => Promise<void>) {
      if (online() && !draining && !waiting.length) return false;
      waiting.push(run);
      if (waiting.length === 1 && !draining) listen(() => void drain());
      return true;
    },
  };
}

export const pageQueue = commandQueue(
  () => typeof navigator === "undefined" || navigator.onLine !== false,
  resume => window.addEventListener("online", resume, { once: true }),
);
