import { it } from "bun:test";
import { call, key, writes } from "./handlers.ts";

// No database context: any query here would throw.
it.each(writes)("guards %s in order, before Postgres", async action => {
  await call(action, 403, { origin: null, userId: null });
  await call(action, 403, { origin: "https://elsewhere.test" });
  await call(action, 401, { userId: null });
  if (action !== "undo") {
    await call(action, 400, { id: null });
    await call(action, 400, { id: key().toUpperCase() });
  }
});

it("rejects bad addresses before parsing fields, including NUL and cuid2 in a command address", async () => {
  for (const bad of ["!bad", "bad\0address"]) {
    for (const action of ["card", "mark", "wishlist", "game"] as const)
      await call(action, 404, { params: { slug: bad }, type: null });
    await call("maker", 404, { params: { handle: bad } });
    await call("chip", 404, { params: { chip: bad } });
    await call("undo", 404, { params: { id: bad } });
  }
  await call("mark", 404, { params: { kind: "likes" } });
  await call("undo", 404, { params: { id: "a".repeat(24) } });
  await call("undo", 404, { params: { id: key().toUpperCase() } });
  await call("card", 401, { userId: null });
  await call("sweep", 404);
});

it("checks the media type, streamed byte size and exact JSON fields before checking the key", async () => {
  await call("mark", 415, { type: "application/jsonp", id: null });
  await call("taste", 413, { body: "é".repeat(4097), id: null });
  for (const body of ["{", "null", "[]", { on: 1 }, { on: false, extra: true }]) await call("game", 400, { body });
  await call("taste", 400, { body: { game: "abc\0", kind: "game", direction: "more" } });
});
