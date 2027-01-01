// How much anyone may send at once (src/features/shell/body-limit.ts).
import { expect, it } from "bun:test";
import { globSync, readFileSync } from "node:fs";
import { MOST_FORM, MOST_WORDS, withinLimit } from "../../../src/features/shell/body-limit.ts";

const post = (body: BodyInit, headers?: Record<string, string>) =>
  new Request("https://ruken.test/", { method: "POST", body, headers, duplex: "half" } as RequestInit);
const stream = (pieces: number) => {
  let sent = 0;
  return new ReadableStream<Uint8Array>({
    pull(out) {
      if (sent++ < pieces) out.enqueue(new Uint8Array(100_000));
      else out.close();
    },
  });
};

it("refuses what says it is too long, unread", () => {
  const request = post("{}", { "content-length": String(MOST_WORDS + 1) });
  expect(withinLimit(request, "/api/play/beat")).toMatchObject({ status: 413 });
  expect(withinLimit(request, null)).toMatchObject({ status: 413 });
  expect(request.bodyUsed).toBe(false);
});

it("leaves an ordinary request, and a file, as they are", () => {
  const words = post("{}", { "content-length": "2" }),
    file = post("x", { "content-length": "30000000" });
  expect(withinLimit(words, "/api/play/beat")).toBe(words);
  for (const route of [
    "/api/make/[game]/clips/[shape]",
    "/api/make/[game]/pictures",
    "/api/make/[game]/look/banner",
    "/api/make/[game]/zip/[upload]/[piece=piece]",
    "/api/v1/games/[game]/videos/[shape]",
    "/api/v1/page/photo",
    "/api/creators/posts/[post=id]/file",
    "/api/make/[game]/extras/[extra=id]/picture",
    "/api/v1/games/[game]/extras/[code]/picture",
  ])
    expect(withinLimit(file, route)).toBe(file);
});

it("lets a form with a picture be as long as that", () => {
  const form = (length: number) => post("x", { "content-length": String(length) });
  const [fits, over] = [form(MOST_FORM), form(MOST_FORM + 1)];
  expect(withinLimit(fits, "/make/page/[room]")).toBe(fits);
  expect(withinLimit(over, "/make/page/[room]")).toMatchObject({ status: 413 });
});

it("cuts one that doesn't say its length where it gets too long", async () => {
  const read = (pieces: number) => (withinLimit(post(stream(pieces)), "/webhooks/didit") as Request).arrayBuffer();
  expect((await read(3)).byteLength).toBe(300_000);
  await expect(read(11)).rejects.toThrow("Too much was sent");
});

it("knows every address that takes a file", () => {
  // The whole request is handed on, or its body or type is read by hand: words go through `bodyOf`, `readJson` or `json()`.
  const takes =
    /\.\w+\([^()]*(?:\([^()]*\)[^()]*)*,\s*(?:event\.)?request\)|uploadBytes\(|checkedLength\(|\brequest\.body\b|\bupload\((?:event|request)/;
  const file = post("x", { "content-length": "30000000" });
  const routes = globSync("src/routes/api/**/+server.ts").filter(path => takes.test(readFileSync(path, "utf8")));
  const refused = routes
    .map(path => path.replace(/^src\/routes/, "").replace(/\/\+server\.ts$/, ""))
    .filter(route => withinLimit(file, route) !== file);
  expect(routes.length).toBeGreaterThan(12);
  // It reads when the inbox was opened from its body by hand, a few bytes.
  expect(refused).toEqual(["/api/inbox/seen"]);
});
