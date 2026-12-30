import { beforeEach, describe, expect, it } from "bun:test";
import { giveApp } from "../../../src/features/pages/apps/give.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";

const app = { file: "Ruken-mac.dmg", version: "1.2.3", bytes: 9, sha256: "" };
const BYTES = "the app's";
let files: MemoryFileStore;
beforeEach(async () => {
  files = new MemoryFileStore();
  await files.put("apps/1.2.3/Ruken-mac.dmg", new TextEncoder().encode(BYTES));
});
const ask = async (name = app.file, headers: Record<string, string> = {}, method = "GET") =>
  giveApp(files, name, new Request(`https://ruken.example/apps/get/${name}`, { method, headers }), { mac: app });

describe("a listed app", () => {
  it("comes whole, as a file to save that nothing in between keeps", async () => {
    const answer = await ask();
    expect([answer.status, await answer.text()]).toEqual([200, BYTES]);
    expect(answer.headers.get("content-disposition")).toBe('attachment; filename="Ruken-mac.dmg"');
    expect(answer.headers.get("content-length")).toBe("9");
    expect(answer.headers.get("cache-control")).toBe("private, no-cache");
  });

  it("says its size to a HEAD, without the file", async () => {
    const answer = await ask(app.file, {}, "HEAD");
    expect([answer.status, answer.headers.get("content-length"), await answer.text()]).toEqual([200, "9", ""]);
  });

  it("isn't sent again to someone who has it", async () => {
    const etag = (await ask()).headers.get("etag") ?? "";
    expect((await ask(app.file, { "if-none-match": etag })).status).toBe(304);
  });

  it("goes on where a download stopped, but starts again when the file has changed", async () => {
    const etag = (await ask()).headers.get("etag") ?? "";
    const rest = await ask(app.file, { range: "bytes=4-", "if-range": etag });
    expect([rest.status, await rest.text()]).toEqual([206, BYTES.slice(4)]);
    const changed = await ask(app.file, { range: "bytes=4-", "if-range": '"an older one"' });
    expect([changed.status, await changed.text()]).toEqual([200, BYTES]);
  });
});

it("a file that isn't listed, or isn't there, is missing, and an unlisted one is never looked for", async () => {
  for (const name of ["Ruken-windows.exe", "../Ruken-mac.dmg", "ruken-mac.dmg", "constructor", ""])
    expect((await ask(name)).status).toBe(404);
  expect(files.reads).toEqual([]);
  await files.delete("apps/1.2.3/Ruken-mac.dmg");
  expect((await ask()).status).toBe(404);
});
