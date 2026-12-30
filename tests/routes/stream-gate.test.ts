import { expect, mock, test } from "bun:test";

mock.module("../../src/lib/server/generated/prisma/client.ts", () => import("../support/generated/prisma/client.ts"));
const { GET } = await import("../../src/routes/api/creators/stream/[post=id]/+server.ts");

test("a shut gate answers a stream's address with 404 before it looks at where the request is from", async () => {
  const url = new URL("https://example.test/api/creators/stream/" + "a".repeat(24));
  const ask = (headers: Record<string, string>) =>
    GET({
      url,
      params: { post: "a".repeat(24) },
      request: new Request(url, { headers }),
      locals: { viewer: null, root: { auth: { production: true } } },
    } as never);
  for (const headers of [{}, { origin: url.origin }, { origin: "https://elsewhere.test" }])
    expect((await ask(headers as Record<string, string>)).status).toBe(404);
});
