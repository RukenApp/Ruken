// Home's game when the database was asleep, through the connections a request really gets.
import { expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { EventEmitter } from "node:events";
import type pg from "pg";
import { HOME_WAIT_MS, homePick } from "../../../src/features/pages/home/picks.ts";
import { createSharedClient, databasePerRequest, prisma } from "../../../src/lib/server/db.ts";
import { FirstFreePool } from "../../../src/lib/server/pool.ts";
import { sharedAnswer } from "../../../src/lib/server/shared-answer.ts";
import { TestClock } from "../../support/test-clock.ts";

let asked = 0;
/** A connection whose database wakes at the first question, which takes longer than Home waits. */
class Sleepy extends EventEmitter {
  connect(opened: () => void) {
    setTimeout(opened, 1);
  }
  query(...given: unknown[]) {
    const answer = Bun.sleep(asked++ ? 1 : HOME_WAIT_MS + 50).then(() => ({ fields: [], rows: [], rowCount: 0 })),
      then = given.at(-1);
    return typeof then === "function" ? void answer.then(rows => then(null, rows)) : answer;
  }
  async end(closed?: () => void) {
    closed?.();
  }
  getTransactionStatus() {
    return "I";
  }
}
class Client {
  _requestHandler = {
    dataloader: new (class {
      request() {}
    })(),
  };
  #connection: ReturnType<PrismaPg["connect"]>;
  constructor({ adapter }: { adapter: { connect(): ReturnType<PrismaPg["connect"]> } }) {
    this.#connection = adapter.connect();
  }
  async ask() {
    await (await this.#connection).queryRaw({ sql: "select 1", args: [], argTypes: [] });
  }
}

it("keeps the game for the next visitor, though this one's connection closed before the database woke", async () => {
  const connect = () =>
    new PrismaPg(
      new FirstFreePool(
        { Client: Sleepy as unknown as typeof pg.Client, max: 4, connectionTimeoutMillis: 5_000 },
        () => {},
      ),
      { disposeExternalPool: true },
    ).connect();
  const client = createSharedClient(connect, Client as never);
  const after: Promise<unknown>[] = [],
    lines: string[] = [],
    kept = new Map<string, Response>();
  const visit = (resolve: () => Promise<Response>) =>
    databasePerRequest(
      () => client,
      work => void after.push(work),
    )({ event: {}, resolve } as never);
  const ask = () => (prisma() as unknown as Client).ask();
  const home = () =>
    sharedAnswer(
      "home",
      900,
      late =>
        homePick({
          shown: async () => {
            await ask();
            return [{ slug: "one", name: "One", oneLine: "", wide: { poster: "", files: [] } }] as never;
          },
          // One question after another, as the real read asks them.
          glanceOf: async () => {
            await ask();
            return null;
          },
          clock: new TestClock("2027-01-01T12:00:00Z"),
          picks: [{ from: "2026-12-22", slug: "one" }],
          log: line => lines.push(line),
          late,
        }),
      task =>
        void after.push(
          Promise.resolve(
            visit(async () => {
              await task();
              return new Response();
            }),
          ),
        ),
      {
        match: async key => kept.get(String(key))?.clone(),
        put: async (key, answer) => void kept.set(String(key), answer),
      },
    );
  const seen: unknown[] = [];
  const open = () =>
    visit(async () => {
      seen.push(await home());
      return new Response();
    });
  await open();
  while (after.length) await after.shift();
  await open();
  expect(seen).toEqual([null, expect.objectContaining({ slug: "one" })]);
  expect(lines).toEqual([]);
  expect(asked).toBeGreaterThan(2);
});
