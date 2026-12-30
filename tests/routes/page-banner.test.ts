import { expect, it } from "bun:test";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../src/lib/server/link-check.ts";
import { createOffLooker } from "../../src/lib/server/looker.ts";
import { createFakePictureChecker } from "../../src/lib/server/picture-check.ts";
import { PUT, DELETE } from "../../src/routes/api/make/page/banner/+server.ts";
import { MemoryFileStore } from "../support/memory-file-store.ts";
import { jpegFile, PLACE, segment } from "../support/picture-files.ts";

const url = new URL("https://example.test/api/make/page/banner");
const member = { userId: "member", handle: "member" };

function fixture() {
  const files = new MemoryFileStore();
  let bannerKey: string | null = null;
  const tx = {
    $queryRaw: (sql: TemplateStringsArray) =>
      sql[0]?.includes("MakerPage") ? [{ id: "page" }] : [{ bannerKey, sections: null }],
    mediaCheck: {
      findMany: async () => [],
      findFirst: async () => null,
      findUnique: async () => ({ id: "check" }),
      create: async () => ({ id: "check" }),
      findUniqueOrThrow: async () => ({ key: files.keys()[0] }),
      updateMany: async () => ({ count: 1 }),
      deleteMany: async () => ({ count: 0 }),
    },
    user: { findUnique: async () => ({ adultOn: new Date("2000-01-01") }) },
    aiCall: { create: async () => ({ id: "call" }) },
    pageTakedown: { findFirst: async () => null },
    $executeRaw(_sql: TemplateStringsArray, _page: string, key: string | null) {
      bannerKey = key;
    },
  };
  const handler = databasePerRequest(
    () =>
      ({
        $transaction: (run: (client: typeof tx) => Promise<unknown>) => run(tx),
      }) as never,
    () => {},
  );

  async function send(
    method: "PUT" | "DELETE",
    status: number,
    { origin = url.origin, viewer = member as typeof member | null, type = "image/jpeg", body = jpegFile() } = {},
  ) {
    const request = new Request(url, {
      method,
      headers: { origin, "content-type": type, "content-length": String(body.length) },
      body,
    });
    const result = await handler({
      event: {} as never,
      resolve: async () =>
        (method === "PUT" ? PUT : DELETE)({
          request,
          url,
          locals: {
            viewer,
            root: {
              files,
              pictures: createFakePictureChecker(),
              links: createFakeLinkChecker(),
              looker: createOffLooker(),
              runInBackground: () => {},
            },
          },
          cookies: { get: () => "en" },
        } as never),
    });
    expect(result.status).toBe(status);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    if (status === 204) expect(result.body).toBeNull();
    return request;
  }
  return { send, files };
}

it("checks origin, sign-in, type and size before reading picture bytes", async () => {
  const { send, files } = fixture();
  for (const method of ["PUT", "DELETE"] as const) {
    await send(method, 403, { origin: "https://elsewhere.test", viewer: null });
    await send(method, 401, { viewer: null });
  }
  expect((await send("PUT", 415, { type: "image/svg+xml" })).bodyUsed).toBe(false);
  expect((await send("PUT", 413, { body: new Uint8Array(5_000_001) })).bodyUsed).toBe(false);
  for (const body of [new TextEncoder().encode("svg"), new Uint8Array([255, 216, 255]), jpegFile().slice(0, 30)])
    await send("PUT", 400, { body });
  expect(files.keys()).toEqual([]);
});

it("sets and clears a banner with private empty responses", async () => {
  const { send, files } = fixture();
  await send("PUT", 204, { body: jpegFile({ after: [segment(0xfe, PLACE)] }) });
  expect(files.keys()).toEqual([expect.stringMatching(/^pages\/banners\/[0-9a-f]{16}\.jpg$/)]);
  expect(new Uint8Array(await new Response((await files.get(files.keys()[0]!))!.body).arrayBuffer())).toEqual(
    jpegFile(),
  );
  await send("DELETE", 204);
  expect(files.keys()).toEqual([]);
});
