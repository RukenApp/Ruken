import { expect, it } from "bun:test";
import { databasePerRequest, type PrismaClient } from "../../src/lib/server/db.ts";
import { GET } from "../../src/routes/api/pages/[handle]/follows/+server.ts";

async function read(
  status: number,
  query = "tab=followers",
  handle = "fern",
  origin?: string,
  count = 1,
  signed = false,
) {
  const url = new URL("https://example.test/api/pages/" + handle + "/follows?" + query);
  const viewer = signed ? { userId: "viewer" } : null;
  const request = new Request(url, { headers: origin ? { origin } : {} });
  const event = {
    url,
    request,
    params: { handle },
    locals: { viewer, root: { auth: { secret: "test" } } },
    getClientAddress: () => "192.0.2.2",
  } as never;
  let key: string | undefined;
  const db = {
    $queryRaw: (_sql: unknown, ...args: string[]) => {
      if (!key) {
        key = args[1];
        return [{ count, lastRequest: BigInt(Date.now()) }];
      }
      return [{ handle: "lumi", name: "Lumi", following: null, photoKey: null }];
    },
    makerPage: {
      findFirst() {
        if (handle === "broken") throw new Error("private database error");
        if (handle === "missing") return null;
        return {
          userId: handle,
          listed: true,
          user: { status: "active", adultOn: handle === "teen" ? null : new Date(0), followers: [], follows: [] },
        };
      },
    },
    personLimit: { findMany: () => (handle === "blocked" ? [{ userId: handle, kind: "block" }] : []) },
  };
  const run = databasePerRequest(
    () => db as unknown as PrismaClient,
    () => {},
  );
  const response = await run({ event, resolve: async () => GET(event) });
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  if (status === 400 || status === 403 || handle === "!") expect(key).toBeUndefined();
  else if (signed) expect(key).toBe("api:pages:follows:user:viewer");
  else expect(key).toMatch(/^api:pages:follows:address:[a-f0-9]{64}$/);
  if (status !== 200) expect(await response.clone().text()).toBe("");
  return response;
}

it("validates the origin, handle, tab, query and canonical cursor before reading", async () => {
  await read(403, undefined, "fern", "https://elsewhere.test");
  await read(404, undefined, "!");
  for (const query of [
    "",
    "tab=other",
    "tab=following&q=" + "a".repeat(41),
    "tab=followers&cursor=",
    "tab=followers&cursor=bad",
    "tab=followers&cursor=" + btoa("2026-02-31T00:00:00.000Z/user").replace(/=+$/, ""),
  ])
    await read(400, query);
  const response = await read(200);
  expect(await response.json()).toEqual({
    people: [{ handle: "lumi", name: "Lumi", following: null, photo: null }],
    next: null,
  });
  await read(200, "tab=following", "fern", "https://example.test");
});

it("keeps refusals indistinguishable and server errors private", async () => {
  const missing = await read(404, undefined, "missing", undefined, 1, true);
  for (const handle of ["blocked", "teen"]) {
    const response = await read(404, undefined, handle, undefined, 1, true);
    expect([...response.headers]).toEqual([...missing.headers]);
    expect(await response.bytes()).toEqual(await missing.clone().bytes());
  }
  await read(500, "tab=following&q=private", "broken");
});

it("limits visitors and members separately", async () => {
  for (const signed of [false, true]) {
    const max = signed ? 120 : 30;
    await read(200, undefined, "fern", undefined, max, signed);
    const response = await read(429, undefined, "fern", undefined, max + 1, signed);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  }
});
