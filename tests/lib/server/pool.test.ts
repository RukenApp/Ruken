// Who gets which of a request's connections (src/lib/server/pool.ts), on `pg`'s real pool with pretend connections. Each
// one opens, and each query is answered, only when a test says so. An upgrade of `pg` that hands connections out in
// another way fails here.
import { EventEmitter } from "node:events";
import { expect, it } from "bun:test";
import type pg from "pg";
import { FirstFreePool } from "../../../src/lib/server/pool.ts";

const SHORT = 40,
  LONG = 60_000;

function setUp({
  waitMs = LONG,
  opens = () => true,
  refuses = () => false,
  refusal = refused(),
  closes = true,
}: {
  waitMs?: number;
  opens?: (nth: number) => boolean;
  refuses?: (nth: number) => boolean;
  refusal?: Error;
  closes?: boolean;
} = {}) {
  const connections: Pretend[] = [],
    reports: string[] = [];
  class Pretend extends EventEmitter {
    readonly nth = connections.push(this);
    readonly asked: string[] = [];
    readonly answers: ((error?: Error) => void)[] = [];
    closed = false;
    _queryable = true;
    status = "I";
    opened: (error?: Error) => void = () => {};
    // `pg` cuts a connection that takes too long by its stream, and the connection then says that it is closed.
    readonly connection = {
      stream: {
        destroy: () => {
          this.closed = true;
          this.opened(new Error("cut"));
        },
      },
    };
    connect(opened: (error?: Error) => void) {
      this.opened = opened;
      if (refuses(this.nth)) queueMicrotask(() => opened(refusal));
      else if (opens(this.nth)) queueMicrotask(() => opened());
    }
    query(text: string, _values: unknown, answered: (error?: Error, result?: unknown) => void) {
      this.asked.push(text);
      const answer = (error?: Error) => answered(error, { rows: [this.nth] });
      if (text.startsWith("slow")) this.answers.push(answer);
      else queueMicrotask(answer);
    }
    // Asked twice to end, it says twice that it did, as `pg`'s does. Without `closes` its socket never says so.
    end(ended: () => void) {
      this.closed = true;
      if (closes) queueMicrotask(ended);
    }
    breaks() {
      this._queryable = false;
      this.emit("error", new Error("the connection broke"));
    }
    ref() {}
    unref() {}
    getTransactionStatus() {
      return this.status;
    }
    isConnected() {
      return true;
    }
  }
  const options = { max: 4, connectionTimeoutMillis: waitMs, Client: Pretend as unknown as new () => pg.ClientBase };
  const pool = new FirstFreePool(
    options,
    why => reports.push(why.message),
    () => 0,
  );
  /** Which connection answered. */
  const ask = async (text: string): Promise<number> => (await pool.query(text)).rows[0] as unknown as number;
  return { pool, connections, reports, ask };
}

const quiet = () => new Promise(resolve => setImmediate(resolve));
const failed = (work: Promise<unknown>) =>
  work.then(
    () => {
      throw new Error("It was answered.");
    },
    (error: Error) => error,
  );
const failure = (work: Promise<unknown>) =>
  work.then(
    () => "answered",
    (error: Error) => error.message,
  );
const refused = () =>
  Object.assign(new Error("connect ECONNREFUSED 10.1.2.3:5432"), {
    code: "ECONNREFUSED",
    address: "10.1.2.3",
    port: 5432,
  });
const REFUSED = "It failed with ECONNREFUSED.",
  STUCK = "It was still opening after 0.04 seconds.";

it("answers what is asked side by side over the open connections when one never opens, and says so once", async () => {
  const { pool, connections, reports, ask } = setUp({ waitMs: SHORT, opens: nth => nth < 3 });
  await ask("the session");
  const answered = await Promise.all(["a", "b", "c"].map(ask));
  expect(answered.every(nth => nth < 3)).toBe(true);
  expect(connections.flatMap(({ asked }) => asked).sort()).toEqual(["a", "b", "c", "the session"]);
  expect(reports).toEqual([]);
  // The request ends. `pg` cuts the stuck one, and the others are closed.
  await pool.end();
  expect(connections.map(({ closed }) => closed)).toEqual([true, true, true]);
  expect(reports).toEqual([STUCK]);
});

it("fails what was asked at the limit when no connection opens, and says so once", async () => {
  const { connections, reports, ask } = setUp({ waitMs: SHORT, opens: () => false });
  expect(await Promise.all(["a", "b", "c", "d", "e"].map(text => failure(ask(text))))).toEqual(
    Array(5).fill("No database connection opened within 0.04 seconds."),
  );
  expect(connections.flatMap(({ asked }) => asked)).toEqual([]);
  expect(reports).toEqual([STUCK]);
});

it("fails after three tries when the database refuses every connection, and never says where the database is", async () => {
  const { connections, reports, ask } = setUp({ refuses: () => true });
  const asked = Promise.all(["a", "b"].map(text => failed(ask(text))));
  for (const error of await asked) {
    expect(error).toMatchObject({ message: "No database connection opened.", cause: { message: REFUSED } });
    expect(Bun.inspect(error)).not.toMatch(/10\.1\.2\.3|5432/);
  }
  expect(connections).toHaveLength(6);
  expect(reports).toEqual([REFUSED]);
});

it("answers when a connection that was refused opens at the next try, and sends each query once", async () => {
  const { connections, reports, ask } = setUp({ refuses: nth => nth <= 2 });
  expect((await Promise.all(["a", "b"].map(ask))).every(nth => nth > 2)).toBe(true);
  expect(connections.flatMap(({ asked }) => asked).sort()).toEqual(["a", "b"]);
  expect(reports).toEqual([REFUSED]);
});

it("doesn't try again for a request that ended meanwhile", async () => {
  const { pool, connections, ask } = setUp({ refuses: () => true });
  const asked = failed(ask("a"));
  await quiet();
  void pool.end();
  expect((await asked).message).toBe("No database connection opened.");
  expect(connections).toHaveLength(1);
});

it("says that a connection was refused, and gives it as the reason when the open one stays busy", async () => {
  const { connections, reports, ask } = setUp({ waitMs: SHORT, opens: nth => nth === 1 });
  await ask("the session");
  const slow = ask("slow"),
    waits = failed(ask("b"));
  await quiet();
  connections[1]!.opened(refused());
  expect(reports).toEqual([REFUSED]);
  expect(await waits).toMatchObject({
    message: "Every open database connection was busy for 0.04 seconds.",
    cause: { message: REFUSED },
  });
  connections[0]!.answers[0]!();
  expect(await slow).toBe(1);
  expect(reports).toEqual([REFUSED]);
});

it("keeps only a short code of why a connection didn't open", async () => {
  for (const [error, why] of [
    [Object.assign(new Error('database "secret" does not exist'), { code: "3D000" }), "It failed with 3D000."],
    [Object.assign(new Error("no"), { code: "db.secret.example" }), "It failed without a code."],
    [new Error("cannot connect to db.secret.example"), "It failed without a code."],
  ] as const) {
    const { reports, ask } = setUp({ refuses: () => true, refusal: error });
    const asked = failed(ask("a"));
    expect(await asked).toMatchObject({ cause: { message: why } });
    expect(reports).toEqual([why]);
  }
});

it("counts a connection that says twice that it didn't open once", async () => {
  const { connections, reports, ask } = setUp({ opens: () => false });
  const asked = ["a", "b"].map(text => failure(ask(text)));
  connections[0]!.opened(refused());
  connections[0]!.opened(refused());
  await quiet();
  // The other one is still on its way, and serves both.
  connections[1]!.opened();
  expect(await Promise.all(asked)).toEqual(["answered", "answered"]);
  expect(reports).toEqual([REFUSED]);
});

it("fails a query at once, and only once, when a connection can't even be made", async () => {
  const reports: string[] = [],
    loose: unknown[] = [],
    keep = (error: unknown) => loose.push(error);
  // `pg`'s own connection, which can't read this address.
  const pool = new FirstFreePool(
    { connectionString: "postgres://secret:secret@[bad", max: 4, connectionTimeoutMillis: SHORT },
    why => reports.push(why.message),
  );
  let told = 0;
  process.on("unhandledRejection", keep);
  try {
    pool.connect(() => {
      told++;
    });
    expect(told).toBe(1);
    expect(await failed(pool.query("a"))).toMatchObject({
      message: "No database connection opened.",
      cause: { message: "It failed with ERR_INVALID_URL." },
    });
    await new Promise(resolve => setTimeout(resolve, SHORT * 2));
  } finally {
    process.off("unhandledRejection", keep);
  }
  expect([told, loose, reports, pool.totalCount]).toEqual([1, [], ["It failed with ERR_INVALID_URL."], 0]);
});

it("keeps a connection that opens after its query was served, for the next one", async () => {
  const { pool, connections, ask } = setUp({ opens: nth => nth === 1 });
  await ask("the session");
  expect(await Promise.all(["a", "b"].map(ask))).toEqual([1, 1]);
  expect([pool.totalCount, pool.idleCount]).toEqual([2, 1]);
  connections[1]!.opened();
  expect([pool.totalCount, pool.idleCount]).toEqual([2, 2]);
  expect(new Set(await Promise.all(["c", "d"].map(ask)))).toEqual(new Set([1, 2]));
  expect(connections).toHaveLength(2);
});

it("closes a connection that opens after the request has ended", async () => {
  const { pool, connections, ask } = setUp({ opens: nth => nth === 1 });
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
  const { pool, connections, ask } = setUp({ opens: nth => nth < 3 });
  const transaction = await pool.connect();
  await transaction.query("BEGIN", [], () => {});
  expect(await Promise.all(["a", "b", "c"].map(ask))).toEqual([2, 2, 2]);
  await transaction.query("COMMIT", [], () => {});
  expect(connections[0]!.asked).toEqual(["BEGIN", "COMMIT"]);
  transaction.release();
  expect(pool.idleCount).toBe(2);
});

it("opens at most four, serves the longest wait first, and says when all of them were busy", async () => {
  const { connections, reports, ask } = setUp({ waitMs: SHORT });
  const slow = [1, 2, 3, 4].map(n => ask("slow " + n)),
    fifth = failure(ask("fifth"));
  expect(await fifth).toBe("Every open database connection was busy for 0.04 seconds.");
  const next = [ask("sixth"), ask("seventh")];
  connections[2]!.answers[0]!();
  expect(await Promise.all(next)).toEqual([3, 3]);
  expect(connections[2]!.asked).toEqual(["slow 3", "sixth", "seventh"]);
  for (const { answers } of connections) answers[0]!();
  expect(await Promise.all(slow)).toEqual([1, 2, 3, 4]);
  expect(connections).toHaveLength(4);
  // They were only busy, for longer than the limit.
  expect(reports).toEqual([]);
});

it("counts how long a connection takes from when it starts to open, not from when it was asked for", async () => {
  const { connections, reports, ask } = setUp({ waitMs: 400, opens: nth => nth < 5 });
  const slow = [1, 2, 3, 4].map(n => failure(ask("slow " + n))),
    fifth = failure(ask("fifth"));
  await Bun.sleep(200);
  connections[0]!.breaks();
  // The fifth query has waited its 400 ms, and the connection opened for it only half of that.
  expect(await fifth).toBe("Every open database connection was busy for 0.4 seconds.");
  await Bun.sleep(50);
  expect(connections).toHaveLength(5);
  expect(reports).toEqual([]);
  connections[4]!.opened();
  for (const { answers } of connections.slice(1, 4)) answers[0]!();
  expect(await Promise.all(slow)).toEqual(["the connection broke", "answered", "answered", "answered"]);
  expect(reports).toEqual([]);
});

it("opens another for a query that waits when the connection before it breaks", async () => {
  const { connections, ask } = setUp({ opens: nth => nth !== 2 });
  await ask("the session");
  const first = failure(ask("slow one")),
    second = ask("b");
  await quiet();
  connections[0]!.answers[0]!(new Error("the connection broke"));
  expect(await first).toBe("the connection broke");
  expect(await second).toBe(3);
  expect(connections.flatMap(({ asked }) => asked)).toEqual(["the session", "slow one", "b"]);
});

it("counts a connection that says twice that it broke once", async () => {
  const { pool, connections, ask } = setUp({ opens: nth => nth < 3 });
  const removed: unknown[] = [];
  pool.on("remove", client => removed.push(client));
  const first = failure(ask("slow one")),
    second = ask("slow two"),
    waits = ask("b");
  await quiet();
  connections[0]!.breaks();
  connections[0]!.breaks();
  await quiet();
  expect(await first).toBe("the connection broke");
  expect(removed).toHaveLength(2);
  // One is opened in its place. When that one and the other on its way are refused, the second is still open.
  expect(connections).toHaveLength(4);
  for (const { opened } of connections.slice(2)) opened(refused());
  connections[1]!.answers[0]!();
  expect(await Promise.all([second, waits])).toEqual([2, 2]);
});

it("opens another for a query that waits when a connection breaks and its socket never says it closed", async () => {
  const { connections, ask } = setUp({ opens: nth => nth !== 2, closes: false });
  const first = failure(ask("slow one")),
    second = ask("b");
  await quiet();
  connections[0]!.breaks();
  expect(await first).toBe("the connection broke");
  expect(await second).toBe(3);
});

it("does the same when a transaction had that connection, which is given back without a word", async () => {
  const { pool, connections, ask } = setUp({ opens: nth => nth !== 2, closes: false });
  const transaction = await pool.connect(),
    second = ask("b");
  transaction.on("error", () => {});
  connections[0]!.breaks();
  transaction.release();
  expect(await second).toBe(3);
});
