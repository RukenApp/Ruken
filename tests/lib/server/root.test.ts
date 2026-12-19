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

it("names a production encoder by the original clip key and leaves previews unbound", async () => {
  const { env } = await import("cloudflare:workers");
  const bindings = env as { ENCODER?: unknown };
  const streamed: string[][] = [];
  bindings.ENCODER = {
    idFromName: (name: string) => "object-" + name,
    get: (id: string) => ({ async stream(key: string) { streamed.push([id, key]); } }),
  };
  try {
    const { rootOf } = await import("../../../src/lib/server/root.ts");
    expect(rootOf("https://preview.test", false).root.encoder).toBeNull();
    const { root } = rootOf();
    for (const key of ["a", "b", "a"]) await root.encoder!.stream(key);
    expect(streamed).toEqual([["object-a", "a"], ["object-b", "b"], ["object-a", "a"]]);
  } finally {
    delete bindings.ENCODER;
  }
});

it("uses the bound send rules and stands in for an absent or unavailable service", async () => {
  const { rootOf } = await import("../../../src/lib/server/root.ts");
  const { env } = await import("cloudflare:workers");
  const bindings = env as { PRIVATE?: unknown };
  const limits = () => rootOf().root.sendLimits();
  const fallback = { rules: [
    { name: "hour", rule: { max: 60, windowMs: 3600000 } },
    { name: "day", rule: { max: 300, windowMs: 86400000 } },
  ] };
  expect(await limits()).toEqual(fallback);
  try {
    const custom = { rules: [{ name: "test", rule: { max: 2, windowMs: 3000 } }] };
    bindings.PRIVATE = { sendLimits: async () => custom };
    expect(await limits()).toEqual(custom);
    bindings.PRIVATE = { sendLimits: async () => ({ rules: [] }) };
    expect(await limits()).toEqual(fallback);
    bindings.PRIVATE = { sendLimits: async () => { throw new Error(); } };
    expect(await limits()).toEqual(fallback);
  } finally {
    delete bindings.PRIVATE;
  }
});
