// How much anyone may send at once (src/features/shell/body-limit.ts).
import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { globSync } from "node:fs";
import { MOST_WORDS, withinLimit } from "../../../src/features/shell/body-limit.ts";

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
    "/make/page/[room]",
  ])
    expect(withinLimit(file, route)).toBe(file);
});

it("cuts one that doesn't say its length where it gets too long", async () => {
  const read = (pieces: number) => (withinLimit(post(stream(pieces)), "/webhooks/didit") as Request).arrayBuffer();
  expect((await read(3)).byteLength).toBe(300_000);
  await expect(read(11)).rejects.toThrow("Too much was sent");
});

it("knows every address that takes a file", () => {
  const takes = /uploadBytes\(|checkedLength\(|\.upload\(|request\.body,|\.part\(|type: file\.type/;
  const file = post("x", { "content-length": "30000000" });
  const routes = globSync("src/routes/**/+{server,page.server}.ts").filter(path =>
    takes.test(readFileSync(path, "utf8")),
  );
  expect(routes.length).toBeGreaterThan(8);
  const refused = routes
    .map(path => path.replace(/^src\/routes/, "").replace(/\/\+(?:page\.)?server\.ts$/, ""))
    .filter(route => withinLimit(file, route) !== file);
  expect(refused).toEqual([]);
});
