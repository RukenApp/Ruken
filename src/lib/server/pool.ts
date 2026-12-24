import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import type { Pool, PoolClient, QueryConfig, QueryResult } from "pg";
import { poolOptions, type RequestConnection } from "./db.ts";

interface Turn {
  client: Promise<PoolClient>;
  waiting: number;
  failed?: Error;
  fail: (error: Error) => void;
}

/**
 * A `pg` pool that sends queries asked for side by side in one trip. `pg`'s own pool hands its connection to one query
 * at a time, so on a request's single connection ten side by side still wait for each other, a trip each. Here they
 * share the connection and are sent at once; Postgres runs them one by one, in the order they were asked.
 *
 * A transaction still has the connection to itself: it waits until the shared queries are answered, and queries asked
 * for outside it wait until it ends.
 */
class SharingPool extends pg.Pool {
  private turn: Turn | null = null;

  // Prisma's adapter always asks with a whole query and never with a callback.
  override query = (async (query: QueryConfig): Promise<QueryResult> => {
    const turn = this.turn ??= this.take();
    turn.waiting++;
    try {
      return await (await turn.client).query(query);
    } catch (error) {
      turn.fail(error as Error);
      throw error;
    } finally {
      if (--turn.waiting === 0) await this.giveBack(turn);
    }
  }) as Pool["query"];

  private take(): Turn {
    const turn: Turn = { client: this.connect(), waiting: 0, fail: (error) => { turn.failed ??= error; } };
    // A connection that breaks fails its queries itself. With nobody listening, its own event would throw as well.
    turn.client.then((client) => client.on("error", turn.fail), () => {});
    return turn;
  }

  /** A connection a query failed on is closed and not used again, as in `pg`'s own pool. */
  private async giveBack(turn: Turn) {
    this.turn = null;
    const client = await turn.client.catch(() => null);
    client?.off("error", turn.fail);
    client?.release(turn.failed);
  }
}

/** Opens a request's connection. `pipeline` is what lets `pg` send a query before the one ahead of it is answered. */
export function openConnection(connectionString: string): Promise<RequestConnection> {
  const pool = new SharingPool({ ...poolOptions(connectionString), pipeline: true });
  return new PrismaPg(pool, { disposeExternalPool: true }).connect();
}
