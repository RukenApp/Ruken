// Who gets which of a request's connections (src/lib/server/pool.ts), on `pg`'s real pool with pretend connections. Each
// one opens, and each query is answered, only when a test says so. An upgrade of `pg` that hands connections out in
// another way fails here.
import { EventEmitter } from "node:events";
import { expect, it } from "bun:test";
import type pg from "pg";
import { FirstFreePool } from "../../../src/lib/server/pool.ts";

const SHORT = 40, LONG = 60_000;

function setUp({ waitMs = LONG, opens = () => true }: { waitMs?: number; opens?: (nth: number) => boolean } = {}) {
  const connections: Pretend[] = [], lines: string[] = [];
  class Pretend extends EventEmitter {
    readonly nth = connections.push(this);
    readonly asked: string[] = [];
    readonly answers: ((error?: Error) => void)[] = [];
    closed = false;
    _queryable = true;
    opened: (error?: Error) => void = () => {};
    // `pg` cuts a connection that takes too long by its stream, and the connection then says that it is closed.
    readonly connection = { stream: { destroy: () => { this.closed = true; this.opened(new Error("cut")); } } };
    connect(opened: (error?: Error) => void) {
      this.opened = opened;
      if (opens(this.nth)) queueMicrotask(() => opened());
    }
    query(text: string, _values: unknown, answered: (error?: Error, result?: unknown) => void) {
      this.asked.push(text);
      const answer = (error?: Error) => answered(error, { rows: [this.nth] });
      if (text.startsWith("slow")) this.answers.push(answer);
      else queueMicrotask(answer);
    }
    end(ended: () => void) { this.closed = true; queueMicrotask(ended); }
    ref() {}
    unref() {}
    isConnected() { return true; }
  }
  const options = { max: 4, connectionTimeoutMillis: waitMs, Client: Pretend as unknown as new () => pg.ClientBase };
  const pool = new FirstFreePool(options, (line) => lines.push(line));
  /** Which connection answered. */
  const ask = async (text: string): Promise<number> => (await pool.query(text)).rows[0] as unknown as number;
  return { pool, connections, lines, ask };
}

const quiet = () => new Promise((resolve) => setImmediate(resolve));
const failure = (work: Promise<unknown>) => work.then(() => "answered", (error: Error) => error.message);

it("answers what is asked side by side over the open connections when one never opens, and says so once", async () => {
  const { pool, connections, lines, ask } = setUp({ waitMs: SHORT, opens: (nth) => nth < 3 });
  await ask("the session");
  const answered = await Promise.all(["a", "b", "c"].map(ask));
  expect(answered.every((nth) => nth < 3)).toBe(true);
  expect(connections.flatMap(({ asked }) => asked).sort()).toEqual(["a", "b", "c", "the session"]);
  expect(lines).toEqual([]);
  // The request ends. `pg` cuts the stuck one, and the others are closed.
  await pool.end();
  expect(connections.map(({ closed }) => closed)).toEqual([true, true, true]);
  expect(lines).toEqual(["database: a connection didn't open within 0.04 seconds."]);
});

it("fails what was asked at the limit when no connection opens, and says so once", async () => {
  const { connections, lines, ask } = setUp({ waitMs: SHORT, opens: () => false });
  expect(await Promise.all(["a", "b", "c", "d", "e"].map((text) => failure(ask(text)))))
    .toEqual(Array(5).fill("No database connection opened within 0.04 seconds."));
  expect(connections.flatMap(({ asked }) => asked)).toEqual([]);
  expect(lines).toHaveLength(1);
});

it("fails at once when the database refuses every connection", async () => {
  const { connections, ask } = setUp({ opens: () => false });
  const asked = Promise.all(["a", "b"].map((text) => failure(ask(text))));
  await quiet();
  for (const { opened } of [...connections]) opened(new Error("refused"));
  expect(await asked).toEqual(["refused", "refused"]);
});

it("keeps a connection that opens after its query was served, for the next one", async () => {
  const { pool, connections, ask } = setUp({ opens: (nth) => nth === 1 });
  await ask("the session");
  expect(await Promise.all(["a", "b"].map(ask))).toEqual([1, 1]);
  expect([pool.totalCount, pool.idleCount]).toEqual([2, 1]);
  connections[1]!.opened();
  expect([pool.totalCount, pool.idleCount]).toEqual([2, 2]);
  expect(new Set(await Promise.all(["c", "d"].map(ask)))).toEqual(new Set([1, 2]));
  expect(connections).toHaveLength(2);
});

it("closes a connection that opens after the request has ended", async () => {
  const { pool, connections, ask } = setUp({ opens: (nth) => nth === 1 });
  await ask("the session");
  await Promise.all(["a", "b"].map(ask));
  const ended = pool.end();
  await quiet();
  expect(connections.map(({ closed }) => closed)).toEqual([true, false]);
  connections[1]!.opened();
  await ended;
  expect(connections.map(({ closed }) => closed)).toEqual([true, true]);
  expect(pool.totalCount).toBe(0);
});

it("keeps a transaction on its own connection while other queries go beside it", async () => {
  const { pool, connections, ask } = setUp({ opens: (nth) => nth < 3 });
  const transaction = await pool.connect();
  await transaction.query("BEGIN", [], () => {});
  expect(await Promise.all(["a", "b", "c"].map(ask))).toEqual([2, 2, 2]);
  await transaction.query("COMMIT", [], () => {});
  expect(connections[0]!.asked).toEqual(["BEGIN", "COMMIT"]);
  transaction.release();
  expect(pool.idleCount).toBe(2);
});

it("opens at most four, serves the longest wait first, and says when all of them were busy", async () => {
  const { connections, lines, ask } = setUp({ waitMs: SHORT });
  const slow = [1, 2, 3, 4].map((n) => ask("slow " + n)), fifth = failure(ask("fifth"));
  expect(await fifth).toBe("Every open database connection was busy for 0.04 seconds.");
  const next = [ask("sixth"), ask("seventh")];
  connections[2]!.answers[0]!();
  expect(await Promise.all(next)).toEqual([3, 3]);
  expect(connections[2]!.asked).toEqual(["slow 3", "sixth", "seventh"]);
  for (const { answers } of connections) answers[0]!();
  expect(await Promise.all(slow)).toEqual([1, 2, 3, 4]);
  expect(connections).toHaveLength(4);
  expect(lines).toEqual([]);
});

it("opens another for a query that waits when the connection before it breaks", async () => {
  const { connections, ask } = setUp({ opens: (nth) => nth !== 2 });
  await ask("the session");
  const first = failure(ask("slow one")), second = ask("b");
  await quiet();
  connections[0]!.answers[0]!(new Error("the connection broke"));
  expect(await first).toBe("the connection broke");
  expect(await second).toBe(3);
  expect(connections.flatMap(({ asked }) => asked)).toEqual(["the session", "slow one", "b"]);
});
