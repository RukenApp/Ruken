import { afterEach, expect, mock, setSystemTime, test } from "bun:test";
import { STUDIOS_SINCE } from "../../src/features/studios/gate.ts";
import { isHttpError, isRedirect } from "@sveltejs/kit";

mock.module("$app/env", () => ({ version: "test" }));
mock.module("../../src/lib/server/generated/prisma/client.ts", () => import("../support/generated/prisma/client.ts"));
const { onTeams } = await import("../../src/routes/studio/studios.server.ts");
const start = await import("../../src/routes/api/studios/+server.ts"),
  team = await import("../../src/routes/api/studios/[studio=id]/+server.ts");

const origin = "https://example.test",
  mia = { userId: "mia", ageBand: "adult" };
function event(production: boolean, viewer: object | null, from = origin) {
  const url = new URL("/studio/switch", origin);
  return {
    url,
    params: { studio: "a".repeat(24) },
    setHeaders() {},
    request: new Request(url, { method: "POST", headers: { origin: from }, body: "{}" }),
    locals: { viewer, person: viewer, held: null, root: { auth: { production } } },
  } as never;
}
afterEach(() => {
  setSystemTime();
});
const thrown = (act: () => unknown) => {
  try {
    act();
    return null;
  } catch (error) {
    return error;
  }
};

test("in production there are no pages about a team and no address to press, whoever comes, until the owner's day", async () => {
  setSystemTime(new Date(Date.parse(STUDIOS_SINCE!) - 1));
  for (const viewer of [null, mia]) {
    const error = thrown(() => onTeams(event(true, viewer)));
    expect(isHttpError(error, 404)).toBe(true);
    for (const press of [start.POST, start.PUT, team.POST]) expect((await press(event(true, viewer))).status).toBe(404);
  }
  setSystemTime(new Date(STUDIOS_SINCE!));
  expect(onTeams(event(true, mia)).userId).toBe("mia");
  expect((await start.POST(event(true, null))).status).toBe(401);
});

test("once they are open they are for whoever is signed in, and a press comes only from Ruken's own pages", async () => {
  expect(onTeams(event(false, mia)).userId).toBe("mia");
  expect(isRedirect(thrown(() => onTeams(event(false, null))))).toBe(true);
  for (const press of [start.POST, start.PUT, team.POST]) {
    expect((await press(event(false, null))).status).toBe(401);
    expect((await press(event(false, mia, "https://elsewhere.test"))).status).toBe(403);
  }
});
