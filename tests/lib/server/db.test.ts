// The request's database (src/lib/server/db.ts): one Prisma client for the whole Worker, and one connection per
// request, opened by the request's first query and closed when the request ends, even when it fails or the person has
// gone (spec slice 1, edge case "leaving mid-request"). A fake client and fake connections stand in for Prisma and pg.
import { describe, expect, it } from "bun:test";
import { createSharedClient, databasePerRequest, prisma, type RequestConnection } from "../../../src/lib/server/db.ts";

/** A connection that counts its queries and whether it was closed. */
function fakeConnection(name: string) {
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

function setUp() {
  const opened: ReturnType<typeof fakeConnection>["seen"][] = [];
  const client = createSharedClient(async () => {
    const { seen, connection } = fakeConnection(`connection ${opened.length + 1}`);
    opened.push(seen);
    return connection;
  }, FakeClient as never) as unknown as FakeClient;
  const handle = databasePerRequest(() => client as never);
  const request = <T>(work: () => Promise<T>) =>
    handle({ event: {} as never, resolve: (async () => new Response(String(await work()))) as never }) as Promise<Response>;
  return { opened, request };
}

describe("the request's database", () => {
  it("opens no connection for a request that asks nothing", async () => {
    const { opened, request } = setUp();
    await request(async () => "no query");
    expect(opened).toEqual([]);
  });

  it("gives each request its own connection and closes it when the request ends", async () => {
    const { opened, request } = setUp();
    const first = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    const second = await request(async () => (prisma() as unknown as FakeClient).whoAnswers());
    expect([await first.text(), await second.text()]).toEqual(["connection 1", "connection 2"]);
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
    const { opened, request } = setUp();
    const failing = request(async () => {
      await (prisma() as unknown as FakeClient).whoAnswers();
      throw new Error("the page broke");
    });
    expect(failing).rejects.toThrow("the page broke");
    await failing.catch(() => {});
    expect(opened[0]?.closed).toBe(true);
  });

  it("refuses the database outside a request", () => {
    expect(() => (prisma() as unknown as FakeClient).whoAnswers()).toThrow("inside a request");
  });
});
