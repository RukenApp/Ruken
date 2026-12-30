import { afterAll, beforeAll, expect, it, mock } from "bun:test";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import * as adapters from "../../src/features/money/adapters.ts";
import { words } from "../../src/lib/words/moneypages/en.ts";
import { createUser } from "../features/accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { asRequest } from "../support/books.ts";
import { aStatement } from "../support/statement.ts";

// A computer that was let in before money opened can't ask about anyone's money. Nobody is paid in production yet, so this puts in a day
// from which computers may, and leaves everything else as it is.
const real = { ...adapters },
  since = "2027-06-01T15:00:00Z",
  production = { auth: { production: true } } as Parameters<typeof adapters.keyReadsMoney>[0];
let database: TestDatabase, db: TestDatabase["prisma"], ask: (event: never) => Promise<Response>;
beforeAll(async () => {
  mock.module("../../src/features/money/adapters.ts", () => ({
    ...real,
    keyReadsMoney: (_: unknown, letInAt: Date) => real.keyReadsMoney(production, letInAt, since, true),
  }));
  ({ POST: ask } = (await import("../../src/routes/api/v1/money/questions/+server.ts")) as unknown as {
    POST: typeof ask;
  });
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  mock.module("../../src/features/money/adapters.ts", () => real);
  await database?.stop();
});

it("takes a question from a computer that was let in since money opened, and from none before", async () => {
  const maker = await createUser(db),
    statement = await aStatement(db, { maker, period: "1911-01" }),
    root = { auth: { production: false, secret: "test-secret", baseURL: "http://localhost" } };
  const asks = async (createdAt: string) => {
    const key =
        "rk_" +
        Array.from(crypto.getRandomValues(new Uint8Array(52)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join(
          "",
        ),
      url = new URL("http://localhost/api/v1/money/questions");
    await db.computerKey.create({
      data: { userId: maker, name: "Laptop", keyHash: sha256(key), createdAt: new Date(createdAt) },
    });
    const body = JSON.stringify({ statement, line: 1, says: "Why so few?" }),
      headers = { authorization: "Bearer " + key, "content-length": String(Buffer.byteLength(body)) };
    const response = await asRequest(db, () =>
      ask({
        request: new Request(url, { method: "POST", headers, body }),
        url,
        params: {},
        locals: { viewer: null, root },
      } as never),
    );
    return [
      response.status,
      await response.json(),
      await db.statementQuestion.count({ where: { statementId: statement } }),
    ];
  };
  expect(await asks("2027-06-01T14:59:59Z")).toEqual([403, { problem: words.computer.again }, 0]);
  expect(await asks(since)).toEqual([200, { says: words.ask.sent }, 1]);
});
