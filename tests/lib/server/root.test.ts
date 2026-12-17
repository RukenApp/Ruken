import { expect, it, mock, spyOn } from "bun:test";
import { address } from "../../support/worker.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { databasePerRequest } from "../../../src/lib/server/db.ts";

it("reads the connection address in the request that first queries the shared client", async () => {
  // Bun runs the Node client. The Worker client expects workerd to supply compiled Wasm.
  mock.module("../../../src/lib/server/generated/prisma/client.ts", () => import("../../support/generated/prisma/client.ts"));
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const seen: string[] = [];
  const connect = spyOn(PrismaPg.prototype, "connect").mockImplementation(async function (this: PrismaPg) {
    seen.push((this as unknown as { config: { connectionString: string } }).config.connectionString);
    throw new Error("stop before opening a socket");
  });
  try {
    const query = (url: string) => address.run(url, async () => {
      const { root, client, afterAnswer } = rootOf();
      await Promise.resolve();
      const handle = databasePerRequest(client, afterAnswer);
      await handle({ event: {} as never, resolve: async () => {
        await root.askDatabase().catch(() => {});
        return new Response();
      } });
    });
    await Promise.all([query("postgres://localhost/one"), query("postgres://localhost/two")]);
    expect(seen.sort()).toEqual(["postgres://localhost/one", "postgres://localhost/two"]);
  } finally {
    connect.mockRestore();
  }
});
