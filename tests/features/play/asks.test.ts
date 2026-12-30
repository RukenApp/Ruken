import { expect, it } from "bun:test";
import { CLOSED_MAX, createAsks, QUIET_MS, STALE_MS } from "../../../src/features/play/asks.ts";

const free = () => true,
  yes = async () => true;
function asks() {
  let now = 0,
    looked = 0;
  const made = createAsks(() => now);
  return {
    quiet: made.quiet,
    closed: made.closed,
    looked: () => looked,
    pass: (ms: number) => {
      now += ms;
    },
    ask: (allowed: () => Promise<boolean> = yes, page: () => boolean = free) =>
      made.take(page, () => {
        looked++;
        return allowed();
      }),
  };
}

it("lets a game open the card, and not again until ten seconds after it went", async () => {
  const { ask, pass, quiet, looked } = asks();
  expect(await ask()).toBe(true);
  pass(60_000);
  quiet();
  pass(QUIET_MS - 1);
  for (let i = 0; i < 20; i++) expect(await ask()).toBe(false);
  // Those never reached Ruken, and they don't make the wait longer.
  expect(looked()).toBe(1);
  pass(1);
  expect(await ask()).toBe(true);
});

it("lets a game open no more once two of its cards were closed, however long it waits", async () => {
  const { ask, closed, looked, pass, quiet } = asks();
  // What was bought, or opened by the person, only starts the wait.
  for (let i = 0; i < 5; i++) {
    expect(await ask()).toBe(true);
    quiet();
    pass(QUIET_MS);
  }
  for (let i = 0; i < CLOSED_MAX; i++) {
    expect(await ask()).toBe(true);
    quiet();
    closed();
    pass(QUIET_MS);
  }
  pass(3_600_000);
  for (let i = 0; i < 5; i++) expect(await ask()).toBe(false);
  expect(looked()).toBe(5 + CLOSED_MAX);
});

it("asks Ruken nothing while the page itself knows the answer", async () => {
  const { ask, looked } = asks();
  expect(await ask(yes, () => false)).toBe(false);
  expect(looked()).toBe(0);
  expect(await ask()).toBe(true);
});

it("looks up one ask at a time, and one that was refused or failed keeps the game quiet as long as a closed card", async () => {
  for (const refused of [
    async () => false,
    async () => {
      throw new Error("no answer");
    },
  ]) {
    const { ask, pass, looked } = asks();
    expect(await Promise.all([ask(refused), ask(), ask()])).toEqual([false, false, false]);
    expect(looked()).toBe(1);
    expect(await ask()).toBe(false);
    pass(QUIET_MS);
    expect(await ask()).toBe(true);
    expect(looked()).toBe(2);
  }
});

it("drops an answer that comes too late, when the game was paused, or after a card the person opened has gone", async () => {
  const late = asks();
  expect(
    await late.ask(async () => {
      late.pass(STALE_MS + 1);
      return true;
    }),
  ).toBe(false);
  // On a slow connection a game could otherwise have the store read without an end.
  late.pass(QUIET_MS - 1);
  expect(await late.ask()).toBe(false);
  expect(late.looked()).toBe(1);
  late.pass(1);
  expect(await late.ask()).toBe(true);
  let playing = true;
  expect(
    await asks().ask(
      async () => {
        playing = false;
        return true;
      },
      () => playing,
    ),
  ).toBe(false);
  const closed = asks();
  expect(
    await closed.ask(async () => {
      closed.quiet();
      return true;
    }),
  ).toBe(false);
});
