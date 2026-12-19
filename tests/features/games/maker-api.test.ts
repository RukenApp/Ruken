import { describe, expect, it } from "bun:test";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as answers } from "../../../src/routes/api/make/[game]/answers/+server.ts";
import { POST as send } from "../../../src/routes/api/make/[game]/send/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/state/+server.ts";

import { POST as clips } from "../../../src/routes/api/make/[game]/clips/[shape]/+server.ts";
import { POST as pictures } from "../../../src/routes/api/make/[game]/pictures/+server.ts";
import { POST as updates } from "../../../src/routes/api/make/[game]/updates/+server.ts";

for (const [path, handler] of Object.entries({ answers, send, state, clips, pictures, updates })) {
  describe("POST /api/make/[game]/" + path, () => {
    const url = new URL("https://ruken.test/api/make/test/" + path);
    const call = (origin: string | null, signedIn = true) => handler({
      url, params: { game: "test" }, locals: { viewer: signedIn ? { userId: "me" } : null },
      request: new Request(url, { method: "POST", headers: origin ? { origin } : {}, body: "{}" }),
    } as never);
    it("rejects signed-out, missing Origin and foreign Origin requests before any read", async () => {
      expect((await call(url.origin, false)).status).toBe(401);
      expect((await call(null)).status).toBe(403);
      expect((await call("https://other.test")).status).toBe(403);
    });
    it("looks up only the signed-in maker's game, before validating the body", async () => {
      const handle = databasePerRequest(() => ({ game: { findFirst({ where }: { where: object }) {
        expect(where).toMatchObject({ slug: "test", makerUserId: "me" });
        return null;
      } } }) as never, () => {});
      const response = await handle({ event: {} as never, resolve: async () => call(url.origin) });
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ problem: "We can't find that game." });
    });
  });
}
