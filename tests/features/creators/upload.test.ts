import { expect, it } from "bun:test";
import { GET, POST } from "../../../src/routes/api/creators/posts/+server.ts";
import { PUT as words } from "../../../src/routes/api/creators/posts/[post=id]/+server.ts";
import { PUT as file } from "../../../src/routes/api/creators/posts/[post=id]/file/+server.ts";
import { load } from "../../../src/routes/studio/creator/post/+page.server.ts";

const url = new URL("https://ruken.test");
function event(production: boolean, body: unknown, origin = url.origin) {
  return {
    url,
    request: new Request(url, {
      method: "PUT",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    locals: { root: { auth: { production } }, viewer: { userId: "me" } },
    params: { post: "mine" },
  } as never;
}

it("with uploads shut even the game's search and a signed-in creator's own writes are missing", async () => {
  await expect(Promise.resolve(load(event(true, {})))).rejects.toMatchObject({ status: 404 });
  for (const route of [GET, POST, file, words]) {
    const answer = await route(event(true, { says: "hello", send: true }));
    expect([answer.status, answer.headers.get("cache-control"), await answer.text()]).toEqual([404, "no-store", ""]);
  }
});

it("refuses a cross-site write before reading a file or looking up a post", async () => {
  for (const route of [POST, file, words])
    expect((await route(event(false, {}, "https://elsewhere.test"))).status).toBe(403);
});

it("rejects a malformed draft, an extra instruction or more than 100 letters before saving", async () => {
  for (const body of [
    {},
    { game: "moss", bytes: "1", type: "video/mp4" },
    { game: "moss", bytes: 1, type: "video/mp4", state: "shown" },
  ])
    expect((await POST(event(false, body))).status).toBe(400);
  for (const body of [
    {},
    { says: "a".repeat(101) },
    { says: "a\0b" },
    { says: null, send: "yes" },
    { says: "hi", state: "shown" },
  ])
    expect((await words(event(false, body))).status).toBe(400);
});
