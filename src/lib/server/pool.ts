// A request's connections: `pg`'s own pool, with a queue of ours in front, so a waiting query takes whichever connection
// is free first, new or used. On its own `pg` ties a waiting query to the one new connection it opens for it: when that
// one never opened, the query failed at the wait budget while the others stood free.
//
// A query that waits hasn't been sent, so nothing is ever sent twice. The queue uses only what `pg` documents: taking a
// connection and giving it back, the pool's events and counts, and a connection class of one's own.
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { poolOptions, type RequestConnection } from "./db.ts";

type Take = (
  error: Error | undefined,
  client: pg.PoolClient | undefined,
  release: (error?: Error | boolean) => void,
) => void;
type Opened = (error?: Error | null) => void;
/** Told why a connection didn't open: safe to send on, since it never names the database or where it is. */
type Report = (why: Error) => void;

/** `pg` and the system put the database's address, name and user in their words, so only their short code is kept. */
function whyOf(error: unknown): Error {
  const code = (error as { code?: unknown } | undefined)?.code;
  return new Error(
    typeof code === "string" && /^[A-Z0-9_]{2,40}$/.test(code)
      ? `It failed with ${code}.`
      : "It failed without a code.",
  );
}

/** How often a request tries again when no connection opened at all, and about how long before the first of those. */
const OPEN_AGAIN = 2;
const PAUSE_MS = 100;

/** The connections that are opening now, and why the last one that didn't open failed. */
class Openings {
  readonly now = new Set<pg.ClientBase>();
  lastFailure: Error | undefined;
  readonly #waitMs: number;
  readonly #report: Report;

  constructor(waitMs: number, report: Report) {
    this.#waitMs = waitMs;
    this.#report = report;
  }

  /** Reports the first one only: a request says it once. */
  failed(why: Error) {
    const first = this.lastFailure === undefined;
    this.lastFailure = why;
    if (first) this.#report(why);
  }

  /** This one starts to open now. What comes back takes how that ended, and answers false when it was told before. */
  start(client: pg.ClientBase): (error?: Error | null) => boolean {
    let late = false;
    const limit = setTimeout(() => {
      late = true;
      this.failed(new Error(`It was still opening after ${this.#waitMs / 1000} seconds.`));
    }, this.#waitMs);
    this.now.add(client);
    return error => {
      if (!this.now.delete(client)) return false;
      clearTimeout(limit);
      if (error && !late) this.failed(whyOf(error));
      return true;
    };
  }
}

/** The connection class `pg`'s pool opens, watched while it opens. */
function watched(Base: typeof pg.Client, openings: Openings) {
  return class extends Base {
    // The pool makes a connection only when it opens it, and starts its own clock just after. So this clock ends first, and
    // a connection that `pg` cuts at the limit is known as one that was still opening.
    readonly #ended = openings.start(this);

    override connect(): Promise<pg.Client>;
    override connect(opened: Opened): void;
    override connect(opened?: Opened): Promise<pg.Client> | void {
      if (!opened) return super.connect();
      // `pg` can say twice that it failed.
      const once: Opened = error => {
        if (this.#ended(error)) opened(error);
      };
      try {
        super.connect(once);
      } catch (error) {
        once(error as Error);
      }
    }
  };
}

/**
 * Someone who got no answer gives a connection back in the middle of a transaction. The next to take it would write into that one,
 * and keep it, so the connection is closed, which undoes it.
 */
function closeIfOpen(client: pg.PoolClient) {
  const release = client.release;
  client.release = error => {
    const inside = ["T", "E"].includes(client.getTransactionStatus() ?? "");
    release(error ?? (inside ? new Error("Its transaction was still open.") : undefined));
  };
}

export class FirstFreePool extends pg.Pool {
  readonly #waitMs: number;
  readonly #openings: Openings;
  readonly #random: () => number;
  /** The queries and transactions that wait for a connection, the longest first. */
  readonly #waiting: Take[] = [];
  /** The connections that are open, free or not. */
  readonly #open = new Set<pg.ClientBase>();
  /** How often opening one was tried again after all of them failed, and whether the next try is on its way. */
  #retries = 0;
  #retrying = false;
  /** Those that broke while a query or a transaction had them. */
  readonly #broken = new WeakSet<pg.ClientBase>();

  constructor(
    options: pg.PoolConfig & { connectionTimeoutMillis: number },
    report: Report,
    random: () => number = Math.random,
  ) {
    const openings = new Openings(options.connectionTimeoutMillis, report);
    super({ ...options, Client: watched((options.Client ?? pg.Client) as typeof pg.Client, openings) });
    this.#waitMs = options.connectionTimeoutMillis;
    this.#openings = openings;
    this.#random = random;
    this.on("connect", client => {
      this.#open.add(client);
      client.once("error", () => {
        this.#broken.add(client);
      });
    });
    // `pg` says "remove" only once the socket says it closed, which it may never do, or say twice. So a broken connection
    // is also noticed when it breaks while it is free, and when it is given back.
    this.on("remove", client => this.#lost(client));
    this.on("error", (_error, client) => this.#lost(client));
    // `pg` says this just before the connection is free, or gone.
    this.on("release", (error, client) => {
      if (error || this.#broken.has(client)) this.#lost(client);
      else if (this.#waiting.length > 0) queueMicrotask(() => this.#takeFree());
    });
  }

  override connect(): Promise<pg.PoolClient>;
  override connect(take: Take): void;
  override connect(take?: Take): Promise<pg.PoolClient> | void {
    if (take === undefined) {
      return new Promise((resolve, reject) =>
        this.connect((error, client) => (client ? resolve(client) : reject(error))),
      );
    }
    if (this.ending) return super.connect(take);
    const waiting: Take = (...taken) => {
      clearTimeout(limit);
      take(...taken);
    };
    // Prisma gives up on a transaction that can't start sooner than this. It keeps its place here until a connection comes,
    // which Prisma then gives straight back, or until the limit.
    const limit = setTimeout(() => {
      this.#waiting.splice(this.#waiting.indexOf(waiting), 1);
      const seconds = this.#waitMs / 1000;
      take(
        new Error(
          this.#open.size === 0
            ? `No database connection opened within ${seconds} seconds.`
            : `Every open database connection was busy for ${seconds} seconds.`,
          { cause: this.#openings.lastFailure },
        ),
        undefined,
        () => {},
      );
    }, this.#waitMs);
    this.#waiting.push(waiting);
    this.#ask();
  }

  /** Asks `pg` for a connection, free or new, for whoever has waited longest when it comes. */
  #ask() {
    try {
      super.connect((_error, client) => {
        if (!client) return this.#giveUp();
        closeIfOpen(client);
        const take = this.#waiting.shift();
        // Its query was served while it opened, so it is kept for the next one, or closed if the request has ended.
        if (take) take(undefined, client, client.release);
        else client.release();
      });
    } catch (error) {
      // `pg` couldn't even make one, for example from an address it can't read.
      this.#openings.failed(whyOf(error));
      this.#retries = OPEN_AGAIN;
      this.#giveUp();
    }
  }

  /**
   * When nothing is open or on its way, waiting longer is no use. But most failures to open pass in a moment, and no query has been
   * sent, so it is tried again first. The pause differs each time, so that everyone who was refused together doesn't come back together.
   */
  #giveUp() {
    if (this.#open.size > 0 || this.#openings.now.size > 0 || this.#retrying) return;
    if (this.#retries < OPEN_AGAIN && this.#waiting.length > 0 && !this.ending) {
      this.#retrying = true;
      setTimeout(
        () => {
          this.#retrying = false;
          // Each query that waits asks again, since the ones before were answered with the failure.
          for (let left = this.#waiting.length; left > 0; left--) this.#ask();
        },
        PAUSE_MS * 2 ** this.#retries++ * (0.5 + this.#random()),
      );
      return;
    }
    for (const take of this.#waiting.splice(0))
      take(new Error("No database connection opened.", { cause: this.#openings.lastFailure }), undefined, () => {});
  }

  /** A query may have been waiting for this one, so another is opened in its place, once `pg` has let go of it. */
  #lost(client: pg.ClientBase) {
    if (this.#open.delete(client) && this.#waiting.length > 0)
      queueMicrotask(() => {
        if (this.#waiting.length > 0) this.#ask();
      });
  }

  #takeFree() {
    if (this.#waiting.length > 0 && this.idleCount > this.waitingCount) this.#ask();
  }
}

/** Opens nothing yet: the request's first query does. `report` hears of the first connection that didn't open. */
export function connectRequest(connectionString: string, report: Report): Promise<RequestConnection> {
  return new PrismaPg(new FirstFreePool(poolOptions(connectionString), report), {
    disposeExternalPool: true,
  }).connect();
}
