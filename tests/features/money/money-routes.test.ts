import { expect, it } from "bun:test";
import { FANS_SINCE } from "../../../src/features/money/fans.ts";
import { SHARES_SINCE } from "../../../src/features/money/shares.ts";
import { load as money } from "../../../src/routes/studio/money/+page.server.ts";
import { load as statement } from "../../../src/routes/studio/money/statements/[statement=id]/+page.server.ts";
import { GET as file } from "../../../src/routes/studio/money/statements/[statement=id]/file/+server.ts";
import { GET as told } from "../../../src/routes/api/v1/money/+server.ts";
import { GET as toldShares } from "../../../src/routes/api/v1/money/shares/+server.ts";
import { POST as asksThere } from "../../../src/routes/api/v1/money/questions/+server.ts";
import { GET as toldStatement } from "../../../src/routes/api/v1/money/statements/[statement]/+server.ts";

// Nothing here has a database, so whoever is refused is refused before anything is read about them.
const origin = "https://test.ruken.invalid",
  viewer = { userId: "maker", sessionId: "session" },
  id = "a".repeat(24),
  one = "/studio/money/statements/" + id;
const PAGES = [
  ["/studio/money", money],
  [one, statement],
  [one + "/file", file],
] as [path: string, answer: (event: never) => unknown][];

function open(path: string, answer: (event: never) => unknown, production: boolean, who: typeof viewer | null) {
  const url = new URL(path, origin),
    event = {
      request: new Request(url),
      url,
      params: { statement: id },
      cookies: { get: () => undefined },
      setHeaders: () => {},
      depends: () => {},
      locals: { viewer: who, root: { auth: { production } } },
    };
  return Promise.resolve()
    .then(() => answer(event as never))
    .then(
      () => 200,
      (thrown: { status?: number; location?: string }) => thrown.location ?? thrown.status,
    );
}

it.each(PAGES)("has no %s while nobody can be paid, and shows a stranger none of it", async (path, answer) => {
  // Money itself also opens for who shares and for who brings fans, each from the owner's date for it.
  if (path !== "/studio/money" || (SHARES_SINCE === null && FANS_SINCE === null))
    for (const who of [null, viewer]) expect(await open(path, answer, true, who)).toBe(404);
  // The page asks for the file. A sign-in page in its place would be saved as one.
  expect(await open(path, answer, false, null)).toBe(
    path.endsWith("/file") ? 401 : "/sign-in?next=" + encodeURIComponent(path),
  );
});

it("has no money in the terminal while its page is shut, whatever key asks", async () => {
  const shares = SHARES_SINCE === null,
    all = shares && FANS_SINCE === null;
  for (const [answer, shut] of [
    [told, all],
    [toldShares, shares],
    [toldStatement, true],
    [asksThere, true],
  ] as const)
    if (shut)
      for (const authorization of [undefined, "Bearer rk_" + "a".repeat(52)]) {
        const url = new URL("/api/v1/money", origin),
          request = new Request(url, { headers: { ...(authorization && { authorization }) } });
        const response = await answer({
          request,
          url,
          params: { statement: id },
          locals: { viewer: null, root: { auth: { production: true } } },
        } as never);
        expect([response.status, await response.json()]).toEqual([404, { problem: "This isn't here." }]);
      }
});
