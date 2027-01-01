import { expect, it, spyOn } from "bun:test";
import { failedMarkOf, factsKeyOf, FAN_LIMIT_MS } from "../../src/features/games/ladders.ts";
import "../support/worker.ts";

const modulePath = "../../cloudflare/encoder/durable-object.ts";
const { ClipEncoder } = await import(modulePath);

const fan = (round: number) => `fan/abcdefghijklmnopqrstuvwx/${round}/original.webm`;
const maker = "clips/abcdefghij/wide-0123456789abcdef.mov";

/** Keep the object and bucket across restarts. Like an alarm in Workers, ring once at a time, but accept
 * new requests at any point, including in the middle of an encode. */
function lineOf(look?: (post: string, round: number) => Promise<void>) {
  const jobs = new Map<string, unknown>(),
    files = new Map<string, string>(),
    made: string[] = [];
  let when: number | null = null,
    pending = Promise.resolve(),
    running = 0,
    most = 0;
  const storage = {
    get: (key: string) => structuredClone(jobs.get(key)),
    put: (key: string, value: unknown) => jobs.set(key, structuredClone(value)),
    delete: (key: string) => jobs.delete(key),
    setAlarm: (at: number) => {
      when = at;
    },
    getAlarm: () => when,
    transaction(work: (tx: unknown) => Promise<void>) {
      return (pending = pending.then(() => work(storage)));
    },
  };
  const bucket = {
    get: (key: string) => (files.has(key) ? { body: new Blob([files.get(key)!]).stream() } : null),
    head: (key: string) => (files.has(key) ? {} : null),
    put: (key: string, bytes: Uint8Array) => files.set(key, new TextDecoder().decode(bytes)),
    list: ({ prefix }: { prefix: string }) => ({
      objects: [...files.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key })),
      truncated: false,
    }),
    delete: (one: string | string[]) => {
      for (const key of [one].flat()) files.delete(key);
    },
  };
  const container = {
    running: false,
    busy: false,
    start() {
      if (this.busy) throw new Error("No instance free");
      this.running = true;
      most = Math.max(most, ++running);
    },
    async destroy() {
      await Promise.resolve();
      this.running = false;
      running--;
    },
    answer: async (key: string) => new Response(key, { status: 422, headers: { "x-refused": "too_long" } }),
    getTcpPort: () => ({
      fetch: async (url: string, init?: RequestInit): Promise<Response> => {
        if (url.endsWith("/health")) return new Response("ok");
        const headers = new Headers(init?.headers),
          key = await new Response(init?.body).text();
        made.push(key);
        if (headers.get("x-limit-ms") !== "600000" || headers.get("x-look") !== "1" || !files.has(failedMarkOf(key)))
          throw new Error("Missing limit, look or attempt");
        return container.answer(key);
      },
    }),
  };
  const restart = () => new ClipEncoder({ storage, container }, { GAME_FILES: bucket }, look);
  const encoder = restart();
  const queue = async (n: number) => {
    files.set(fan(n), fan(n));
    await encoder.line(fan(n));
  };
  const ring = async () => {
    expect(when).not.toBeNull();
    when = null;
    const active = restart();
    await Promise.all([active.alarm(), active.alarm()]);
    expect(running).toBe(0);
  };
  return {
    queue,
    ring,
    encoder,
    files,
    container,
    made,
    most: () => most,
    when: () => when,
    mark: (n: number) => JSON.parse(files.get(failedMarkOf(fan(n))) ?? "null"),
  };
}

it("takes ten in order, including a duplicate and new requests during an encode, across restarts", async () => {
  const line = lineOf();
  await Promise.all([1, 2, 1, 3, 4, 5, 6, 7, 8, 9].map(line.queue));
  const answer = line.container.answer;
  line.container.answer = async key => {
    if (key === fan(1)) await Promise.all([line.queue(1), line.queue(10)]);
    return answer(key);
  };
  for (let i = 1; i <= 10; i++) {
    await line.ring();
    expect(line.made).toHaveLength(i);
    expect(line.mark(i)).toMatchObject({ tries: 1, why: "too_long" });
  }
  expect(line.made).toEqual(Array.from({ length: 10 }, (_, n) => fan(n + 1)));
  expect([line.most(), line.when()]).toEqual([1, null]);
  await expect(line.encoder.stream(fan(1))).rejects.toThrow();
  await expect(line.encoder.line(maker)).rejects.toThrow();
});

it("waits for makers, except removed clips and those that gave up or wait an hour", async () => {
  const line = lineOf();
  line.files.set(maker, "maker");
  await line.queue(1);
  const now = Date.now();
  await line.ring();
  expect(line.when()!).toBeGreaterThanOrEqual(now + 60_000);
  expect([line.mark(1), line.made]).toEqual([null, []]);
  line.files.set(failedMarkOf(maker), JSON.stringify({ tries: 3, at: 0 }));
  await line.ring();
  await line.queue(2);
  line.files.set(failedMarkOf(maker), JSON.stringify({ tries: 1, at: Date.now() }));
  await line.ring();
  await line.queue(3);
  line.files.delete(failedMarkOf(maker));
  line.files.set("undo/later/note", JSON.stringify([maker]));
  await line.ring();
  expect(line.made).toEqual([fan(1), fan(2), fan(3)]);
});

it("asks for just the completed round and advances even when the app is down", async () => {
  const calls: [string, number][] = [];
  const line = lineOf(async (post, round) => {
    calls.push([post, round]);
    throw new Error("App down");
  });
  await line.queue(7);
  await line.queue(8);
  line.files.set(factsKeyOf(fan(7)), "done");
  await line.ring();
  await line.ring();
  expect(calls).toEqual([["abcdefghijklmnopqrstuvwx", 7]]);
  expect(line.made).toEqual([fan(8)]);
  expect(line.when()).toBeNull();
});

it("no instance costs no try, a crash goes to the tail, and three tries are all", async () => {
  const line = lineOf(),
    now = Date.now();
  await line.queue(1);
  line.container.busy = true;
  await line.ring();
  await line.queue(2);
  expect(line.when()!).toBeGreaterThanOrEqual(now + 300_000);
  expect(line.mark(1)).toBeNull();
  line.container.busy = false;
  const answer = line.container.answer;
  line.container.answer = async key => {
    if (key === fan(1)) throw new Error("crash");
    return answer(key);
  };
  for (let i = 0; i < 4; i++) await line.ring();
  expect(line.made).toEqual([fan(1), fan(2), fan(1), fan(1)]);
  expect(line.mark(1)).toMatchObject({ tries: 3, why: "ours" });
  expect(line.when()).toBeNull();
});

it("recovers a dead third alarm, skips a completed clip, and stops waiting for a silent port", async () => {
  const line = lineOf();
  for (const n of [1, 2, 3]) await line.queue(n);
  line.files.set(failedMarkOf(fan(1)), JSON.stringify({ tries: 3, at: 0 }));
  line.container.start();
  await line.ring();
  expect(line.mark(1)).toMatchObject({ tries: 3, why: "ours" });
  line.files.set(factsKeyOf(fan(2)), "done");
  line.files.delete(fan(2));
  await line.ring();
  expect(line.files.get(factsKeyOf(fan(2)))).toBe("done");
  line.container.answer = () => new Promise<never>(() => {});
  const timeout = AbortSignal.timeout.bind(AbortSignal),
    limits: number[] = [];
  const clock = spyOn(AbortSignal, "timeout").mockImplementation(ms => {
    limits.push(ms);
    return timeout(50);
  });
  try {
    await line.ring();
  } finally {
    clock.mockRestore();
  }
  expect(limits).toEqual([60_000, FAN_LIMIT_MS + 60_000]);
  expect(line.made).toEqual([fan(3)]);
  expect(line.mark(3)).toMatchObject({ tries: 1 });
  expect(line.when()).not.toBeNull();
});

it("queues a clip once, checks the bucket on alarm and destroys the container", async () => {
  const clip = "clips/abcdefghij/wide-0123456789abcdef.mov";
  const jobs = new Map<string, string>();
  const alarms: number[] = [];
  const reads: string[] = [];
  const storage = {
    get: jobs.get.bind(jobs),
    put: jobs.set.bind(jobs),
    delete: jobs.delete.bind(jobs),
    setAlarm: (time: number) => alarms.push(time),
    getAlarm: () => alarms.at(-1) ?? null,
  };
  const container = {
    running: false,
    start() {
      this.running = true;
    },
    destroy() {
      this.running = false;
    },
    getTcpPort() {
      return { fetch: async () => new Response("ok") };
    },
  };
  const bucket = {
    get(key: string) {
      expect(container.running).toBe(true);
      reads.push(key);
      return null;
    },
    list: () => ({ objects: [], truncated: false }),
  };
  const encoder = new ClipEncoder({ storage, container }, { GAME_FILES: bucket });
  await encoder.stream(clip);
  await encoder.stream(clip);
  expect(alarms).toHaveLength(1);
  expect(reads).toEqual([]);
  await encoder.alarm();
  expect(reads).toEqual([clip]);
  expect(jobs.size).toBe(0);
  expect(container.running).toBe(false);
});

it.each([
  [undefined, null],
  [false, null],
  [true, "1"],
])("with look %p it asks the container for what our AI looks at only then", async (look, asked) => {
  const jobs = new Map<string, unknown>(),
    heard: (string | null)[] = [];
  const storage = {
    get: jobs.get.bind(jobs),
    put: jobs.set.bind(jobs),
    delete: jobs.delete.bind(jobs),
    setAlarm: () => {},
  };
  const container = {
    running: true,
    start() {},
    destroy() {
      this.running = false;
    },
    getTcpPort: () => ({
      fetch: async (url: string, init?: RequestInit) => {
        if (url.endsWith("/health")) return new Response("ok");
        heard.push(new Headers(init?.headers).get("x-look"));
        return new Response("no", { status: 422 });
      },
    }),
  };
  const kept = { size: 1, httpEtag: '"a"' },
    bucket = {
      get: (key: string) => (key.endsWith("failed") ? null : { ...kept, body: new Blob(["x"]).stream() }),
      head: () => kept,
      put() {},
      delete() {},
      list: () => ({ objects: [], truncated: false }),
    };
  const encoder = new ClipEncoder({ storage, container }, { GAME_FILES: bucket });
  await encoder.stream("clips/abcdefghij/wide-0123456789abcdef.mov", look);
  await encoder.alarm();
  expect([heard, jobs.size]).toEqual([[asked], 0]);
});

it("keeps a maker's clip in line while every container is at work, and rings again for one whose alarm was given up", async () => {
  const clip = "clips/abcdefghij/wide-0123456789abcdef.mov",
    jobs = new Map<string, unknown>(),
    read: string[] = [];
  let alarm: number | null = null,
    free = false;
  const storage = {
    get: jobs.get.bind(jobs),
    put: jobs.set.bind(jobs),
    delete: jobs.delete.bind(jobs),
    setAlarm: (at: number) => (alarm = at),
    getAlarm: () => alarm,
  };
  const container = {
    running: false,
    start() {
      if (!free) throw new Error("No instance free");
      this.running = true;
    },
    destroy() {
      this.running = false;
    },
    getTcpPort: () => ({ fetch: async () => new Response("ok") }),
  };
  const bucket = {
    get: (key: string) => (read.push(key), null),
    list: () => ({ objects: [], truncated: false }),
  };
  const encoder = new ClipEncoder({ storage, container }, { GAME_FILES: bucket });
  const ring = () => ((alarm = null), encoder.alarm());
  await encoder.stream(clip);
  const now = Date.now();
  await ring();
  expect(alarm!).toBeGreaterThanOrEqual(now + 60_000);
  expect([jobs.get("clip"), read]).toEqual([clip, []]);
  // Our AI's looks were turned on while it waited.
  await encoder.stream(clip, true);
  expect(jobs.get("look")).toBe(true);
  // Cloudflare gave up on the alarm, and the hourly job asks for the clip again.
  alarm = null;
  await encoder.stream(clip);
  expect(alarm).not.toBeNull();
  free = true;
  await ring();
  expect([read, jobs.size, alarm, container.running]).toEqual([[clip], 0, null, false]);
  // With none free for an hour it is left to the hourly job.
  free = false;
  await encoder.stream(clip);
  for (let i = 0; i < 60; i++) await ring();
  await expect(ring()).rejects.toThrow("No instance free");
  expect(jobs.size).toBe(0);
});
