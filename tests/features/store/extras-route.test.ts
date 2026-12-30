import { expect, it } from "bun:test";
import { GET } from "../../../src/routes/api/games/[slug]/extras/+server.ts";

/** Neither answer reads a row, so there is no database here. */
async function ask(slug: string, production: boolean, viewer: unknown) {
  const request = new Request(`https://test.ruken.invalid/api/games/${slug}/extras`);
  return GET({
    request,
    params: { slug },
    cookies: { get: () => undefined },
    locals: { viewer, root: { auth: { production } } },
  } as unknown as Parameters<typeof GET>[0]);
}

it("doesn't exist while buying isn't open, whoever asks, nor for a name no game can have", async () => {
  for (const viewer of [null, { userId: "test" }])
    for (const [slug, production] of [
      ["moss-runner", true],
      ["Moss Runner", false],
    ] as const) {
      const response = await ask(slug, production, viewer);
      expect(response.status).toBe(404);
      expect(await response.text()).toBe("");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
});
