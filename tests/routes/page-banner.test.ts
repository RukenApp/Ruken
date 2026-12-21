import { expect, it } from "bun:test";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { PUT, DELETE } from "../../src/routes/api/make/page/banner/+server.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";

const url = new URL("https://example.test/api/make/page/banner");

it("checks origin before sign-in and refuses non-picture bytes without writing a banner", async () => {
  const files = new MemoryFileStore();
  for (const method of ["PUT", "DELETE"]) {
    for (const [origin, viewer, status] of [["https://elsewhere.test", null, 403], [url.origin, null, 401],
      [url.origin, { userId: "member", handle: "member" }, 400]] as const) {
      if (status === 400 && method === "DELETE") continue;
      const request = new Request(url, { method, headers: { origin, "content-type": "image/jpeg", "content-length": "3" }, body: "svg" });
      const handler = databasePerRequest(() => ({} as never), () => {});
      const result = await handler({ event: {} as never, resolve: async () => (method === "PUT" ? PUT : DELETE)({
        request, url, locals: { viewer, root: { files } }, cookies: { get: () => "en" },
      } as never) });
      expect(result.status).toBe(status);
      expect(result.headers.get("cache-control")).toBe("private, no-store");
    }
  }
  expect(files.keys()).toEqual([]);
});
