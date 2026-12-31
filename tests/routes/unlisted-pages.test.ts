import { expect, it } from "bun:test";
import "../support/worker.ts";

// Every address off ruken.io is unlisted, so only the page's own answer shows whether it asks to be left out there.
it("sheets, searches and the join page ask search engines to leave them out", async () => {
  const pages = {
    "/sign-in": await import("../../src/routes/sign-in/+page.server.ts"),
    "/sign-up": await import("../../src/routes/sign-up/+page.server.ts"),
    "/forgot-password": await import("../../src/routes/forgot-password/+page.server.ts"),
    "/search": await import("../../src/routes/search/+page.server.ts"),
    "/join": await import("../../src/routes/join/+layout.server.ts"),
  };
  for (const [path, { load }] of Object.entries(pages)) {
    const headers: Record<string, string> = {};
    const event = {
      url: new URL("https://ruken.io" + path),
      route: { id: path },
      locals: { viewer: null, root: {} },
      setHeaders(more: Record<string, string>) {
        Object.assign(headers, more);
        // The rest of the page needs the database.
        throw new Error("told");
      },
    };
    await expect((async () => load(event as never))(), path).rejects.toThrow("told");
    expect(headers["x-robots-tag"], path).toBe("noindex");
  }
});
