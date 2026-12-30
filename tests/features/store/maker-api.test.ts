import { expect, it } from "bun:test";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as add } from "../../../src/routes/api/make/[game]/extras/+server.ts";
import { DELETE as remove, PATCH as change } from "../../../src/routes/api/make/[game]/extras/[extra=id]/+server.ts";
import { PUT as picture } from "../../../src/routes/api/make/[game]/extras/[extra=id]/picture/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/extras/[extra=id]/state/+server.ts";

const one = "/" + "a".repeat(24);
for (const [method, path, handler] of [
  ["POST", "", add],
  ["PATCH", one, change],
  ["DELETE", one, remove],
  ["PUT", one + "/picture", picture],
  ["POST", one + "/state", state],
] as const) {
  const url = new URL("https://ruken.test/api/make/test/extras" + path);
  const call = (origin: string | null, signedIn = true) =>
    (handler as (event: never) => Promise<Response>)({
      url,
      params: { game: "test", extra: one.slice(1) },
      locals: { viewer: signedIn ? { userId: "me" } : null, root: { files: {} } },
      request: new Request(url, { method, headers: origin ? { origin } : {}, body: "{}" }),
    } as never);

  it(`${method} extras${path.replace(one, "/<id>")} looks at Origin, then at who asks, then for their own game, before anything they sent`, async () => {
    for (const [origin, signedIn, status] of [
      [null, true, 403],
      ["https://other.test", true, 403],
      [url.origin, false, 401],
    ] as const) {
      const answer = await call(origin, signedIn);
      expect([answer.status, answer.headers.get("cache-control")]).toEqual([status, "no-store"]);
    }
    const handle = databasePerRequest(
      () =>
        ({
          game: {
            findFirst({ where }: { where: object }) {
              expect(where).toMatchObject({ slug: "test", makerUserId: "me" });
              return null;
            },
          },
        }) as never,
      () => {},
    );
    const answer = await handle({ event: {} as never, resolve: async () => call(url.origin) });
    expect([answer.status, await answer.json()]).toEqual([404, { problem: "We can't find that game." }]);
  });
}
