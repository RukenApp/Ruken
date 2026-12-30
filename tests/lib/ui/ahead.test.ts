// Fetching ahead waits its turn: what the person came for has the network first (/feed's first load).
import { expect, it } from "bun:test";
import { ahead, atFirstSign } from "../../../src/lib/ui/ahead.ts";

function start() {
  const waiting = new Map<number, () => void>();
  let ids = 0;
  let fetched = 0;
  const page = { busy: true };
  const stop = ahead(
    () => fetched++,
    {
      setTimeout: run => (waiting.set(++ids, run), ids),
      clearTimeout: id => void waiting.delete(id as number),
    },
    () => page.busy,
  );
  const look = () => {
    const due = [...waiting.values()];
    waiting.clear();
    for (const run of due) run();
  };
  return { page, stop, look, fetched: () => fetched };
}

it("fetches once, when nothing on the page is loading any more", () => {
  const { page, look, fetched } = start();
  look();
  look();
  expect(fetched()).toBe(0);
  page.busy = false;
  expect(fetched()).toBe(0);
  look();
  look();
  expect(fetched()).toBe(1);
});

it("does not wait for ever on something that never loads", () => {
  const { look, fetched } = start();
  for (let i = 0; i < 20; i++) look();
  expect(fetched()).toBe(1);
});

it("fetches nothing for a page the person has left", () => {
  const { page, stop, look, fetched } = start();
  look();
  stop();
  page.busy = false;
  look();
  expect(fetched()).toBe(0);
});

it("says on the page that something is still to come, until the last of it is asked for or left", () => {
  const real = globalThis.document,
    marked: boolean[] = [];
  globalThis.document = {
    documentElement: { toggleAttribute: (_: string, on: boolean) => marked.push(on) },
  } as unknown as Document;
  try {
    const one = start(),
      other = start();
    one.page.busy = false;
    one.look();
    expect(marked).toEqual([true, true, true]);
    other.stop();
    other.stop();
    expect(marked).toEqual([true, true, true, false]);
  } finally {
    globalThis.document = real;
  }
});

it("at the first sign of someone there it fetches once, and never after a stop", () => {
  const on = new EventTarget();
  let fetched = 0;
  atFirstSign(() => fetched++, on);
  expect(fetched).toBe(0);
  for (const sign of ["scroll", "pointerdown", "scroll"]) on.dispatchEvent(new Event(sign));
  expect(fetched).toBe(1);
  atFirstSign(() => fetched++, on)();
  on.dispatchEvent(new Event("keydown"));
  expect(fetched).toBe(1);
});
