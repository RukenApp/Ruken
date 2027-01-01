// The request's database, ported from V1 (fc1b05c, src/lib/server/db.ts). One Prisma client serves the whole Worker,
// and each request gets a few connections of its own, opened as its queries need them and closed when the request ends.
//
// Why one client and not one per request: every Prisma client that starts leaves 1.4 to 2.8 MB behind in a Worker
// (`$disconnect()` does not give it back), which filled V1's Worker and made workerd abort after about 1,000 requests.
// Why each request has its own: a Worker does not let one request use a connection another request opened. Why they are
// closed once the request ends: a request that ends, fails or whose person has gone leaves no connection open behind it.
// The close runs after the answer has gone (the Worker's waitUntil), so a database that hangs never holds the answer.
//
// Nothing here knows Cloudflare: the composition root (root.ts) passes in how to open a connection.
import { AsyncLocalStorage } from "node:async_hooks";
import type { Handle } from "@sveltejs/kit/hooks";
import type { PrismaPg } from "@prisma/adapter-pg";
import type { PrismaClient } from "./generated/prisma/client.ts";
import { beginning } from "./finish-first.ts";
import { WAIT_BUDGET_MS } from "../machines/budget.ts";

export type { PrismaClient };

/** What one request holds: its own small pool of connections, which Prisma's `pg` adapter hands out as one. */
export type RequestConnection = Awaited<ReturnType<PrismaPg["connect"]>>;

/** The calls Prisma's client makes of an adapter, answered by whichever connection the running request opened. */
type RequestScopedAdapter = Pick<
  RequestConnection,
  | "queryRaw"
  | "executeRaw"
  | "executeScript"
  | "startTransaction"
  | "getConnectionInfo"
  | "dispose"
  | "provider"
  | "adapterName"
>;

/**
 * How a request's `pg` pool is set up. A connection answers one query at a time, so what a page asks side by side goes
 * over up to four. They are cheap: Hyperdrive pools the real ones in front of Neon. A Worker opens at most six at the
 * same moment, so this leaves two for files, texts and the AI. Opening one gives up at the wait budget, since `pg` on its
 * own waits for ever on a database that takes the connection and is silent. `pool.ts` says who gets which.
 */
export function poolOptions(connectionString: string) {
  return { connectionString, max: 4, connectionTimeoutMillis: WAIT_BUDGET_MS };
}

/**
 * How long someone waits for one answer. A query may first wait for a connection as long as the wait budget, and `pool.ts`
 * then says why there was none, so this is a little longer than that.
 */
export const QUERY_WAIT_MS = WAIT_BUDGET_MS + 1_000;

const OUTSIDE_A_REQUEST = "The database is only reachable inside a request.";

/** The part of Prisma's request handling that `batchPerRequest` swaps: what takes each call the client makes. */
interface PrismaDataLoader {
  request(query: unknown): Promise<unknown>;
  readonly options: unknown;
}
type PrismaDataLoaderClass = new (options: unknown) => PrismaDataLoader;

/** What a query says when the database took it and then gave no answer in time. */
export class NoAnswer extends Error {
  constructor(ms: number) {
    super(`The database gave no answer within ${ms / 1000} seconds.`);
    this.name = "NoAnswer";
  }
}

/** Waits this long for the database and no longer. The query itself is ended by the database's own limit (the `time_limits` migration). */
function within<T>(ms: number | null, asked: Promise<T>): Promise<T> {
  if (ms === null) return asked;
  let limit: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, fail) => {
    limit = setTimeout(() => {
      fail(new NoAnswer(ms));
    }, ms);
  });
  // An answer that comes too late to be used may be a failure, which nobody else would catch.
  asked.catch(() => {});
  return Promise.race([asked, late]).finally(() => {
    clearTimeout(limit);
  });
}

type Transaction = Awaited<ReturnType<RequestConnection["startTransaction"]>>;

/**
 * The same transaction, whose every step has the time a query has. Once a step got no answer the rest fail at once, since they would wait
 * behind it. Its connection is still given back, and closed then, since its transaction is open (pool.ts): that undoes it.
 */
function timed(transaction: Transaction, ms: number | null): Transaction {
  if (ms === null) return transaction;
  let gone: NoAnswer | undefined;
  return new Proxy(transaction, {
    get(of, name) {
      const value: unknown = Reflect.get(of, name);
      if (typeof value !== "function") return value;
      return (...given: unknown[]) => {
        if (gone && name !== "rollback") return Promise.reject(gone);
        const answer: unknown = (value as (...given: unknown[]) => unknown).apply(of, given);
        if (!(answer instanceof Promise)) return answer;
        if (gone) {
          answer.catch(() => {});
          return Promise.resolve();
        }
        return within(ms, answer).catch((error: unknown) => {
          if (error instanceof NoAnswer) gone = error;
          throw error;
        });
      };
    },
  });
}

interface RequestDatabase {
  /** How long one question may take. Null for a job, which nobody waits for: the database's own limit ends it. */
  waitMs: number | null;
  readonly open: () => PrismaClient;
  client: PrismaClient | undefined;
  /** This request's connection, opened by its first query. */
  connection: Promise<RequestConnection> | undefined;
  /** This request's own Prisma DataLoader, made by its first call (see `batchPerRequest`). */
  loader: PrismaDataLoader | undefined;
  /** Whether what is changed in a game goes into its history: from the day the Privacy page says so (`historyOpen`). */
  readonly history: boolean;
}

const requests = new AsyncLocalStorage<RequestDatabase>();

/**
 * An adapter for the one client: it holds no connection of its own, and hands each call to the connection the running
 * request opened with `connect`, opened when that request first asks.
 */
function requestScopedAdapter(connect: () => Promise<RequestConnection>) {
  const running = () => {
    const request = requests.getStore();
    if (request === undefined) throw new Error(OUTSIDE_A_REQUEST);
    return request;
  };
  const connectionOf = (request: RequestDatabase) => (request.connection ??= connect());
  // Its time starts when it asks. Waiting for a connection has a limit of its own (pool.ts), which says more, so this one ends after it.
  const ask = async <T>(question: (connection: RequestConnection) => Promise<T>): Promise<T> => {
    const request = running(),
      connection = await connectionOf(request);
    return within(request.waitMs, question(connection));
  };
  const adapter: RequestScopedAdapter = {
    provider: "postgres" as const,
    // The adapter this one stands for, which is the name Prisma expects for Postgres through `pg`.
    adapterName: "@prisma/adapter-pg",
    queryRaw: query => ask(connection => connection.queryRaw(query)),
    executeRaw: query => ask(connection => connection.executeRaw(query)),
    executeScript: script => ask(connection => connection.executeScript(script)),
    startTransaction: async isolationLevel => {
      let started: Promise<Transaction> | undefined;
      try {
        return timed(
          await ask(connection => (started = connection.startTransaction(isolationLevel))),
          running().waitMs,
        );
      } catch (error) {
        // One that starts after all has nobody left to end it.
        if (error instanceof NoAnswer) void started?.then(late => late.rollback()).catch(() => {});
        throw error;
      }
    },
    // Asked before any query, so it cannot wait for a request's connection. These are the `pg` adapter's own answers.
    getConnectionInfo: () => ({ schemaName: undefined, maxBindValues: undefined, supportsRelationJoins: true }),
    // Each request's connection is closed by `databasePerRequest`; the shared adapter holds nothing to give back.
    dispose: () => Promise.resolve(),
  };
  return { provider: "postgres" as const, adapterName: adapter.adapterName, connect: () => Promise.resolve(adapter) };
}

/**
 * Gives every request a Prisma DataLoader of its own. Prisma sends the calls made in one tick from a `process.nextTick`
 * the first caller scheduled; with one client for every request, that tick belonged to whichever request called first,
 * which sent the other requests' calls from its own context, and on the Worker it hung them (V1's "Worker's code had
 * hung"). This reaches into Prisma, which has no setting for it, and stops with a message if the field is gone, so a
 * Prisma upgrade cannot quietly bring the hang back.
 */
function batchPerRequest(client: PrismaClient): void {
  const handler = (client as unknown as { _requestHandler?: { dataloader?: PrismaDataLoader } })._requestHandler;
  const shared = handler?.dataloader;
  if (handler === undefined || shared === undefined || typeof shared.request !== "function") {
    throw new Error("Prisma no longer keeps its DataLoader where db.ts expects it; update batchPerRequest.");
  }
  const DataLoader = shared.constructor as PrismaDataLoaderClass;
  handler.dataloader = {
    options: shared.options,
    request: query => {
      const request = requests.getStore();
      // Outside a request nothing can reach the database anyway (the adapter refuses), so Prisma's own loader will do.
      if (request === undefined) return shared.request(query);
      request.loader ??= new DataLoader(shared.options);
      return request.loader.request(query);
    },
  };
}

/** The client every request shares; `connect` opens a request's connection when it first asks. */
export function createSharedClient(
  connect: () => Promise<RequestConnection>,
  Client: new (options: { adapter: ReturnType<typeof requestScopedAdapter> }) => PrismaClient,
): PrismaClient {
  const client = new Client({ adapter: requestScopedAdapter(connect) });
  batchPerRequest(client);
  return client;
}

/**
 * Lets each request reach the database through its own connection, opened when the request first uses it and closed
 * when the request ends, however it ends. `open` gives the client a request uses (the Worker's one shared client).
 * `afterAnswer` is the Worker's waitUntil: the close runs there, after the answer has gone, so a connection that never
 * opens, a query that never ends or a close that fails can neither delay nor change the answer. `waitMs` is how long one
 * question may take, null for work nobody waits for.
 */
export function databasePerRequest(
  open: () => PrismaClient,
  afterAnswer: (work: Promise<unknown>) => void,
  history = true,
  waitMs: number | null = QUERY_WAIT_MS,
): Handle {
  return ({ event, resolve }) => {
    const request: RequestDatabase = {
      open,
      client: undefined,
      connection: undefined,
      loader: undefined,
      history,
      waitMs,
    };
    const begun: Promise<unknown>[] = [];
    return requests.run(request, () =>
      beginning(begun, async () => {
        try {
          return await resolve(event);
        } finally {
          if (request.connection !== undefined) {
            afterAnswer(
              request.connection
                .then(
                  async connection => {
                    await Promise.allSettled(begun);
                    await connection.dispose();
                  },
                  () => {},
                )
                .catch(() => {}),
            );
          }
        }
      }),
    );
  };
}

function currentClient(): PrismaClient {
  const request = requests.getStore();
  if (request === undefined) throw new Error(OUTSIDE_A_REQUEST);
  request.client ??= request.open();
  return request.client;
}

// What `prisma()` answers: each property is read from the running request's client, so code built once can keep
// holding this one object and still reach the request it is serving.
const standIn = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = currentClient();
    const value: unknown = Reflect.get(client, property);
    // A method must run on the real client, not on this stand-in.
    return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(client) : value;
  },
});

/** From here on the running request waits this long for each answer, when that is longer: for work that takes its turn after others. */
export function waitLonger(ms: number) {
  const request = requests.getStore();
  if (request && request.waitMs !== null) request.waitMs = Math.max(request.waitMs, ms);
}

/** Whether the running request writes down what it changes in a game. */
export const keepsHistory = () => requests.getStore()?.history ?? true;

/** The database client of the request that is running. Outside a request, reading from it throws. */
export function prisma(): PrismaClient {
  return standIn;
}
