import { expect, it } from "bun:test";
import "../support/worker.ts";

const modulePath = "../../cloudflare/encoder/durable-object.ts";
const { ClipEncoder } = await import(modulePath);

it("queues a clip once, checks the bucket on alarm and destroys the container", async () => {
  const clip = "clips/abcdefghij/wide-0123456789abcdef.mov";
  const jobs = new Map<string, string>();
  const alarms: number[] = [];
  const reads: string[] = [];
  const storage = {
    get: jobs.get.bind(jobs), put: jobs.set.bind(jobs), delete: jobs.delete.bind(jobs),
    setAlarm: (time: number) => alarms.push(time),
  };
  const container = {
    running: false,
    start() { this.running = true; },
    destroy() { this.running = false; },
    getTcpPort() { return { fetch: async () => new Response("ok") }; },
  };
  const bucket = {
    get(key: string) { expect(container.running).toBe(true); reads.push(key); return null; },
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

it.each([[undefined, null], [false, null], [true, "1"]])("with look %p it asks the container for what our AI looks at only then", async (look, asked) => {
  const jobs = new Map<string, unknown>(), heard: (string | null)[] = [];
  const storage = { get: jobs.get.bind(jobs), put: jobs.set.bind(jobs), delete: jobs.delete.bind(jobs), setAlarm: () => {} };
  const container = {
    running: true, start() {}, destroy() { this.running = false; },
    getTcpPort: () => ({ fetch: async (url: string, init?: RequestInit) => {
      if (url.endsWith("/health")) return new Response("ok");
      heard.push(new Headers(init?.headers).get("x-look"));
      return new Response("no", { status: 422 });
    } }),
  };
  const kept = { size: 1, httpEtag: "\"a\"" }, bucket = {
    get: (key: string) => key.endsWith("failed") ? null : { ...kept, body: new Blob(["x"]).stream() },
    head: () => kept, put() {}, delete() {}, list: () => ({ objects: [], truncated: false }),
  };
  const encoder = new ClipEncoder({ storage, container }, { GAME_FILES: bucket });
  await encoder.stream("clips/abcdefghij/wide-0123456789abcdef.mov", look);
  await encoder.alarm();
  expect([heard, jobs.size]).toEqual([[asked], 0]);
});
