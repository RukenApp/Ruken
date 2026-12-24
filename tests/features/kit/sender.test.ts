import { afterEach, expect, it } from "bun:test";
import { createReporter } from "../../../src/features/kit/kit.browser.ts";
import { TIMES_MAX } from "../../../src/features/kit/limits.ts";
import { createSender, GATHER_MS } from "../../../src/features/kit/sender.ts";

const lost = null;
const kept = () => new Response(null, { status: 204 });
const busy = () => new Response(null, { status: 429, headers: { "retry-after": "42" } });
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

const onLine = Object.getOwnPropertyDescriptor(navigator, "onLine");
const online = (value: boolean) => Object.defineProperty(navigator, "onLine", { configurable: true, value });
afterEach(() => {
  if (onLine) Object.defineProperty(navigator, "onLine", onLine);
  else Reflect.deleteProperty(navigator, "onLine");
});

/** A play whose server gives these answers in turn, then 204. A wait ends when the test says so. */
function open(...answers: (Response | null)[]) {
  const sent: object[] = [], waits: number[] = [], gone: AbortSignal[] = [];
  let go = () => {}, hide = () => {};
  const say = createSender({ session: "play", token: "secret" }, {
    send: async body => {
      const { stats, events } = body as { stats: object; events: object };
      expect(body).toEqual({ session: "play", token: "secret", kind: "signals", stats, events });
      sent.push({ stats, events });
      return answers.length ? answers.shift()! : kept();
    },
    wait: ms => { waits.push(ms); return new Promise<void>(resolve => { go = resolve; }); },
  }, (flush, signal) => { hide = flush; gone.push(signal); });
  return { say, sent, waits, gone, async wait() { go(); await settle(); }, async hide() { hide(); await settle(); } };
}

it("gathers ten seconds of what a game says into one report, and sends nothing when it says nothing", async () => {
  const play = open();
  for (const value of [40, 12, 99, 40]) play.say("best-time", value);
  for (let i = 0; i < 3; i++) play.say("level-done");
  play.say("score", 0);
  expect(play.sent).toEqual([]);
  await play.wait();
  expect(play.sent).toEqual([{ stats: { "best-time": [12, 99], score: [0, 0] }, events: { "level-done": 3 } }]);
  expect(play.waits).toEqual([GATHER_MS]);
  // The page listens for its end only while something waits.
  expect(play.gone.map(signal => signal.aborted)).toEqual([true]);
  play.say("level-done");
  await play.wait();
  expect(play.sent.slice(1)).toEqual([{ stats: {}, events: { "level-done": 1 } }]);
});

it("never sends an event again when its answer was lost, and always a stat", async () => {
  for (const answer of [lost, new Response(null, { status: 500 })]) {
    const play = open(answer);
    play.say("score", 5);
    play.say("level-done");
    await play.wait();
    play.say("score", 3);
    play.say("boss");
    await play.wait();
    expect(play.waits).toEqual([GATHER_MS, 2000]);
    expect(play.sent).toEqual([{ stats: { score: [5, 5] }, events: { "level-done": 1 } }, { stats: { score: [3, 5] }, events: { boss: 1 } }]);
  }
});

it("keeps the highest and the lowest value and every event at the limit, and sends them when the server says", async () => {
  const play = open(busy(), busy());
  play.say("score", 90);
  play.say("level-done");
  await play.wait();
  play.say("score", 10);
  play.say("score", 50);
  play.say("level-done");
  await play.wait();
  await play.wait();
  expect(play.waits).toEqual([GATHER_MS, 42_000, 42_000]);
  expect(play.sent[2]).toEqual({ stats: { score: [10, 90] }, events: { "level-done": 2 } });
  await play.wait();
  expect(play.sent).toHaveLength(3);
});

it("sends at once when the page is hidden, and tries again when that fails", async () => {
  const play = open(lost);
  play.say("score", 7);
  await play.hide();
  expect(play.sent).toEqual([{ stats: { score: [7, 7] }, events: {} }]);
  await play.wait();
  expect(play.sent).toHaveLength(2);
  // Nothing new, so nothing goes.
  await play.hide();
  await play.wait();
  expect(play.sent).toHaveLength(2);
});

it("holds everything while there is no connection, so no event is lost to it", async () => {
  const play = open();
  online(false);
  play.say("level-done");
  await play.wait();
  play.say("level-done");
  await play.hide();
  expect(play.sent).toEqual([]);
  online(true);
  await play.wait();
  expect(play.sent).toEqual([{ stats: {}, events: { "level-done": 2 } }]);
});

it("stops for good once the play is over or isn't this person's", async () => {
  for (const status of [400, 401, 404, 410]) {
    const play = open(new Response(null, { status }));
    play.say("score", 1);
    await play.wait();
    play.say("score", 2);
    await play.wait();
    await play.hide();
    expect(play.sent).toHaveLength(1);
  }
});

it("sends no more codes or times than the server takes, and keeps what waited longest", async () => {
  const play = open(busy());
  for (let i = 0; i < 30; i++) { play.say("stat-" + i, i); play.say("event-" + i); }
  for (let i = 0; i < TIMES_MAX + 5; i++) play.say("event-0");
  await play.wait();
  for (let i = 30; i < 60; i++) play.say("stat-" + i, i);
  play.say("stat-0", 100);
  await play.wait();
  const [first, second] = play.sent as { stats: object; events: Record<string, number> }[];
  expect([Object.keys(first!.stats).length, Object.keys(first!.events).length, first!.events["event-0"]]).toEqual([20, 20, TIMES_MAX]);
  expect(second!.stats).toEqual({ ...first!.stats, "stat-0": [0, 100] });
});

it("sends only what this play may, which is nothing in a test play", async () => {
  const real = globalThis.document;
  let listens = 0;
  Object.assign(globalThis, { document: { addEventListener: () => { listens++; } } });
  try {
    const said = async (takes?: { stats: boolean; events: boolean }) => {
      const sent: object[] = [], waits: (() => void)[] = [];
      const reporter = createReporter({ id: "play", token: "secret" }, () => {}, takes, {
        send: async body => { sent.push(body); return kept(); },
        wait: () => new Promise<void>(resolve => { waits.push(resolve); }),
      });
      reporter.say("score", 1);
      reporter.say("level-done");
      // The sender is a file of its own, which comes with the first of them.
      for (let i = 0; i < 100 && !waits.length; i++) await settle();
      waits.forEach(go => go());
      await settle();
      return sent;
    };
    expect(await said()).toEqual([]);
    expect(await said({ stats: false, events: false })).toEqual([]);
    expect(listens).toBe(0);
    expect(await said({ stats: true, events: false })).toMatchObject([{ kind: "signals", stats: { score: [1, 1] }, events: {} }]);
    expect(await said({ stats: true, events: true })).toMatchObject([{ kind: "signals", stats: { score: [1, 1] }, events: { "level-done": 1 } }]);
  } finally { Object.assign(globalThis, { document: real }); }
});
