import { expect, it } from "bun:test";
import { createReporter, MOST_CODES } from "../../../src/features/kit/kit.browser.ts";
import type { GameNote } from "../../../src/features/play/play.browser.ts";

const lost = null;
const kept = () => new Response(null, { status: 204 });
const earned = (title: string) => Response.json({ title, percent: 12 });

/** A play whose server gives these answers in turn, then 204. A wait ends when the test says so. */
function open(...answers: (Response | null)[]) {
  const sent: object[] = [],
    notes: GameNote[] = [],
    waits: number[] = [];
  let go = () => {};
  const reporter = createReporter({ id: "play", token: "secret" }, note => notes.push(note), undefined, {
    send: async body => {
      sent.push(body);
      return answers.length ? answers.shift()! : kept();
    },
    wait: ms => {
      waits.push(ms);
      return new Promise<void>(resolve => {
        go = resolve;
      });
    },
  });
  const settle = () => new Promise<void>(resolve => setImmediate(resolve));
  return {
    ...reporter,
    sent,
    notes,
    waits,
    settle,
    codes: () => sent.map(body => (body as { code: string }).code),
    async back() {
      go();
      await settle();
    },
  };
}

it("sends a code once in a play, however often the game says it, and tells the note", async () => {
  const play = open(earned("Coin keeper"));
  for (let i = 0; i < 50; i++) play.earn("coin-keeper");
  await play.settle();
  play.earn("coin-keeper");
  await play.settle();
  expect(play.sent).toEqual([{ session: "play", token: "secret", kind: "achievement", code: "coin-keeper" }]);
  expect(play.notes).toEqual([{ kind: "achievement", title: "Coin keeper", percent: 12 }]);
});

it("keeps what a lost connection held back, in order, and shows each note once", async () => {
  const play = open(lost, lost, earned("First"), earned("Second"));
  play.earn("first");
  play.earn("second");
  await play.settle();
  expect(play.codes()).toEqual(["first"]);
  await play.back();
  expect(play.codes()).toEqual(["first", "first"]);
  expect(play.waits).toEqual([2000, 4000]);
  await play.back();
  expect(play.codes()).toEqual(["first", "first", "first", "second"]);
  expect(play.notes.map(note => note.kind === "achievement" && note.title)).toEqual(["First", "Second"]);
});

it("waits as long as the server asks, and a minute at most between tries of its own", async () => {
  const busy = new Response(null, { status: 429, headers: { "retry-after": "42" } });
  const play = open(busy, ...Array.from({ length: 7 }, () => new Response(null, { status: 500 })));
  play.earn("first");
  await play.settle();
  for (let i = 0; i < 8; i++) await play.back();
  expect(play.waits).toEqual([42_000, 2000, 4000, 8000, 16_000, 32_000, 60_000, 60_000]);
  expect(play.sent).toHaveLength(9);
});

it("stops for good once the play is over or isn't this person's", async () => {
  for (const status of [401, 404, 410]) {
    const play = open(new Response(null, { status }));
    play.earn("first");
    play.earn("second");
    await play.settle();
    play.earn("third");
    await play.settle();
    expect(play.codes()).toEqual(["first"]);
    expect(play.notes).toEqual([]);
  }
});

it("sends no more than a set number of codes for a game that makes them up", async () => {
  const play = open();
  for (let i = 0; i < MOST_CODES * 2; i++) play.earn("code-" + i);
  for (let i = 0; i < MOST_CODES * 2 && play.sent.length < MOST_CODES; i++) await play.settle();
  await play.settle();
  expect(play.sent).toHaveLength(MOST_CODES);
});
