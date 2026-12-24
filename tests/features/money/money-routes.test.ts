import { expect, it } from "bun:test";
import { load as money } from "../../../src/routes/studio/money/+page.server.ts";

// Nothing here has a database, so whoever is refused is refused before anything is read about them.
const origin = "https://test.ruken.invalid", viewer = { userId: "maker", sessionId: "session" };
const PAGES = [["/studio/money", money]] as [path: string, load: (event: never) => unknown][];

function open(path: string, load: (event: never) => unknown, production: boolean, who: typeof viewer | null) {
  const url = new URL(path, origin), event = { request: new Request(url), url, params: { statement: "a".repeat(24) }, setHeaders: () => {}, depends: () => {}, locals: { viewer: who, root: { auth: { production } } } };
  return Promise.resolve().then(() => load(event as never)).then(() => 200, (thrown: { status?: number; location?: string }) => thrown.location ?? thrown.status);
}

it.each(PAGES)("has no %s while nobody can be paid, and asks a stranger to sign in", async (path, load) => {
  for (const who of [null, viewer]) expect(await open(path, load, true, who)).toBe(404);
  expect(await open(path, load, false, null)).toBe("/sign-in?next=" + encodeURIComponent(path));
});
