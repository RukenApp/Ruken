// A request's connections: `pg`'s own pool, with a queue of ours in front, so a waiting query takes whichever connection
// is free first, new or used. On its own `pg` ties a waiting query to the one new connection it opens for it: when that
// one never opened, the query failed at the wait budget while the others stood free.
//
// A query that waits hasn't been sent, so nothing is ever sent twice. The queue uses only what `pg` documents: taking a
// connection and giving it back, the pool's events and its counts.
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { poolOptions, type RequestConnection } from "./db.ts";

type Take = (error: Error | undefined, client: pg.PoolClient | undefined, release: (error?: Error | boolean) => void) => void;

export class FirstFreePool extends pg.Pool {
  readonly #waitMs: number;
  readonly #log: (line: string) => void;
  /** The queries and transactions that wait for a connection, the longest first. */
  readonly #waiting: Take[] = [];
  /** The connections asked of `pg` that haven't come yet. */
  #asked = 0;
  /** The connections that are open, free or not. */
  #open = 0;
  #logged = false;

  constructor(options: pg.PoolConfig & { connectionTimeoutMillis: number }, log = (line: string) => console.warn(line)) {
    super(options);
    this.#waitMs = options.connectionTimeoutMillis;
    this.#log = log;
    this.on("connect", () => { this.#open++; });
    this.on("remove", () => {
      this.#open--;
      // A query may have been waiting for this one, so another is opened in its place.
      if (this.#waiting.length > 0) this.#ask();
    });
    // `pg` says this just before the connection is free.
    this.on("release", () => { if (this.#waiting.length > 0) queueMicrotask(() => this.#takeFree()); });
  }

  override connect(): Promise<pg.PoolClient>;
  override connect(take: Take): void;
  override connect(take?: Take): Promise<pg.PoolClient> | void {
    if (take === undefined) {
      return new Promise((resolve, reject) => this.connect((error, client) => client ? resolve(client) : reject(error)));
    }
    if (this.ending) return super.connect(take);
    const waiting: Take = (...taken) => {
      clearTimeout(limit);
      take(...taken);
    };
    const limit = setTimeout(() => {
      this.#waiting.splice(this.#waiting.indexOf(waiting), 1);
      const seconds = this.#waitMs / 1000;
      take(new Error(this.#open === 0
        ? `No database connection opened within ${seconds} seconds.`
        : `Every open database connection was busy for ${seconds} seconds.`), undefined, () => {});
    }, this.#waitMs);
    this.#waiting.push(waiting);
    this.#ask();
  }

  /** Asks `pg` for a connection, free or new, for whoever has waited longest when it comes. */
  #ask() {
    this.#asked++;
    const stuck = setTimeout(() => {
      if (this.#logged || this.totalCount <= this.#open) return;
      this.#logged = true;
      this.#log(`database: a connection didn't open within ${this.#waitMs / 1000} seconds.`);
    }, this.#waitMs);
    super.connect((error, client) => {
      clearTimeout(stuck);
      this.#asked--;
      if (client) {
        const take = this.#waiting.shift();
        // Its query was served while it opened, so it is kept for the next one, or closed if the request has ended.
        if (take) take(undefined, client, client.release);
        else client.release();
      } else if (this.#open === 0 && this.#asked === 0) {
        // Nothing is open or on its way, so waiting longer is no use.
        for (const take of this.#waiting.splice(0)) take(error, undefined, () => {});
      }
    });
  }

  #takeFree() {
    if (this.#waiting.length > 0 && this.idleCount > this.waitingCount) this.#ask();
  }
}

/** Opens nothing yet: the request's first query does. */
export function connectRequest(connectionString: string): Promise<RequestConnection> {
  return new PrismaPg(new FirstFreePool(poolOptions(connectionString)), { disposeExternalPool: true }).connect();
}
