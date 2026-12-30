import { expect, it } from "bun:test";
import * as maker from "../../../src/routes/api/make/[game]/playtesters/+server.ts";
import * as player from "../../../src/routes/api/playtest/[slug]/+server.ts";

for (const [role, routes] of Object.entries({ maker, player }))
  for (const [method, handler] of Object.entries(routes)) {
    it(
      role + " " + method + " playtest endpoint rejects unauthenticated and cross-site requests before reading",
      async () => {
        const url = new URL("https://ruken.test");
        const call = (viewer: boolean, origin?: string) =>
          handler({
            url,
            request: new Request(url, { method, headers: origin ? { origin } : {} }),
            locals: { viewer: viewer ? { userId: "test" } : null },
          } as never);
        expect((await call(false, url.origin)).status).toBe(401);
        expect((await call(true, "https://other.test")).status).toBe(403);
        if (method === "GET") expect((await call(false)).status).toBe(401);
        else expect((await call(true)).status).toBe(403);
      },
    );
  }
