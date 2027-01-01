// The request's database (src/lib/server/db.ts): one Prisma client for the whole Worker, and one connection per
// request, opened by the request's first query and closed when the request ends, even when it fails or the person has
// gone (spec slice 1, edge case "leaving mid-request"). A fake client and fake connections stand in for Prisma and pg.
import { describe, expect, it } from "bun:test";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import {
  createSharedClient,
  databasePerRequest,
  poolOptions,
  prisma,
  type RequestConnection,
} from "../../../src/lib/server/db.ts";
import { finishFirst } from "../../../src/lib/server/finish-first.ts";

const never = new Promise<never>(() => {});

/** A connection that counts its queries and whether it was closed. */
function fakeConnection(name: string, close: () => Promise<void> = async () => {}) {
  const seen = { name, queries: 0, closed: false };
  const connection = {
    queryRaw: async () => {
      seen.queries++;
      return { columnNames: ["name"], columnTypes: [], rows: [[name]] };
    },
    executeRaw: async () => 0,
    executeScript: async () => {},
    startTransaction: async () => {
      throw new Error("not in this test");
    },
    getConnectionInfo: () => ({ supportsRelationJoins: true }),
    dispose: async () => {
      seen.closed = true;
      await close();
    },
  } as unknown as RequestConnection;
  return { seen, connection };
}

/** Stands in for PrismaClient: it keeps the adapter it was given and asks it as Prisma would, through a DataLoader. */
class FakeClient {
  adapter: { connect(): Promise<{ queryRaw(query: unknown): Promise<{ rows: unknown[][] }> }> };
  _requestHandler = { dataloader: { options: {}, request: async (query: unknown) => query } };
  constructor({ adapter }: { adapter: FakeClient["adapter"] }) {
    this.adapter = adapter;
  }
  async whoAnswers(): Promise<unknown> {
    const adapter = await this.adapter.connect();
    return (await adapter.queryRaw({ sql: "SELECT 1", args: [] })).rows[0]?.[0];
  }
}

function setUp({
  connect,
  close,
  waitMs,
  change = connection => connection,
}: {
  connect?: () => Promise<void>;
  close?: () => Promise<void>;
  waitMs?: number | null;
  change?: (connection: RequestConnection) => RequestConnection;
} = {}) {
  const opened: ReturnType<typeof fakeConnection>["seen"][] = [];
  const client = createSharedClient(async () => {
    await connect?.();
    const { seen, connection } = fakeConnection(`connection ${opened.length + 1}`, close);
    opened.push(seen);
    return change(connection);
  }, FakeClient as never) as unknown as FakeClient;
  // What the Worker finishes after the answer has gone (its waitUntil).
  const after: Promise<unknown>[] = [];
  const handle = databasePerRequest(
    () => client as never,
    work => after.push(work),
    true,
    waitMs,
  );
  const request = <T>(work: () => Promise<T>) =>
    handle({
      event: {} as never,
      resolve: (async () => new Response(String(await work()))) as never,
    }) as Promise<Response>;
  const closing = () => Promise.all(after);
  return { opened, request, after, closing };
}

describe("the request's database", () => {
  it("opens no connection for a request that asks nothing", async () => {
    const { opened, request } = setUp();
    await request(async () => "no query");
    expect(opened).toEqual([]);
  });

  it("gives each request its own connection and closes it when the request ends", async () => {
    const { opened, request, closing } = setUp();
    const first = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    const second = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    expect([await first.text(), await second.text()]).toEqual(["connection 1", "connection 2"]);
    await closing();
    expect(opened.map(({ closed }) => closed)).toEqual([true, true]);
  });

  it("uses one connection for every query of one request", async () => {
    const { opened, request } = setUp();
    await request(async () => {
      const db = prisma() as unknown as FakeClient;
      return [await db.whoAnswers(), await db.whoAnswers()].join();
    });
    expect(opened).toHaveLength(1);
    expect(opened[0]?.queries).toBe(2);
  });

  it("closes the connection when the request fails", async () => {
    const { opened, request, closing } = setUp();
    const failing = request(async () => {
      await (prisma() as unknown as FakeClient).whoAnswers();
      throw new Error("the page broke");
    });
    expect(failing).rejects.toThrow("the page broke");
    await failing.catch(() => {});
    await closing();
    expect(opened[0]?.closed).toBe(true);
  });

  it("answers at once, and closes the connection only after work that was told to finish first", async () => {
    const { opened, request, after } = setUp();
    let go = () => {};
    const gate = new Promise<void>(open => (go = open));
    const late: unknown[] = [];
    await request(async () => {
      await (prisma() as unknown as FakeClient).whoAnswers();
      finishFirst(gate.then(async () => late.push(await (prisma() as unknown as FakeClient).whoAnswers())));
      finishFirst(Promise.reject(new Error("no")));
    });
    await Bun.sleep(1);
    expect(opened[0]!.closed).toBe(false);
    go();
    await Promise.all(after);
    expect(late).toEqual(["connection 1"]);
    expect(opened).toEqual([expect.objectContaining({ closed: true })]);
  });

  it("answers without waiting for a connection that never opens", async () => {
    const { request, after } = setUp({ connect: () => never });
    // The page gives up on its query (as /health does at the budget) and answers anyway.
    const answer = await request(async () => {
      void (prisma() as unknown as FakeClient).whoAnswers();
      return "gave up";
    });
    expect(await answer.text()).toBe("gave up");
    expect(after).toHaveLength(1);
  });

  it("gives up on a query that gets no answer, except for a job", async () => {
    const silent = (connection: RequestConnection) =>
      ({ ...connection, queryRaw: () => never }) as unknown as RequestConnection;
    const asks = async () => (prisma() as unknown as FakeClient).whoAnswers();
    expect(setUp({ waitMs: 20, change: silent }).request(asks)).rejects.toThrow("no answer within 0.02 seconds");
    const job = setUp({ waitMs: null, change: silent }).request(asks);
    expect(await Promise.race([job, Bun.sleep(60).then(() => "still waits")])).toBe("still waits");
  });

  it("fails what comes after a step of a transaction with no answer at once, and doesn't wait for its undoing", async () => {
    const asked: string[] = [];
    const step = (name: string) => () => {
      asked.push(name);
      return never;
    };
    const transaction = { queryRaw: step("query"), commit: step("commit"), rollback: step("rollback"), options: {} };
    const { request } = setUp({
      waitMs: 20,
      change: connection => ({ ...connection, startTransaction: async () => transaction }) as never,
    });
    const answer = await request(async () => {
      const adapter = (await (prisma() as unknown as FakeClient).adapter.connect()) as unknown as RequestConnection;
      const steps = await adapter.startTransaction();
      const said = [];
      for (const run of [() => steps.queryRaw({} as never), () => steps.commit(), () => steps.rollback()])
        said.push(
          await run().then(
            () => "done",
            (error: Error) => error.name,
          ),
        );
      return said.join();
    });
    expect(await answer.text()).toBe("NoAnswer,NoAnswer,done");
    expect(asked).toEqual(["query", "rollback"]);
  });

  it("answers without waiting for a close that never ends", async () => {
    const { opened, request } = setUp({ close: () => never });
    const answer = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    expect(await answer.text()).toBe("connection 1");
    expect(opened[0]?.closed).toBe(true);
  });

  it("keeps a ready answer when the close fails", async () => {
    const { request, closing } = setUp({
      close: async () => {
        throw new Error("the socket was already gone");
      },
    });
    const answer = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    expect(await answer.text()).toBe("connection 1");
    expect(await closing()).toEqual([undefined]);
  });

  it("gives up opening a connection at the wait budget, at most four connections per request", () => {
    expect(poolOptions("postgres://db")).toEqual({
      connectionString: "postgres://db",
      max: 4,
      connectionTimeoutMillis: WAIT_BUDGET_MS,
    });
  });

  it("refuses the database outside a request", () => {
    expect(() => (prisma() as unknown as FakeClient).whoAnswers()).toThrow("inside a request");
  });
});
