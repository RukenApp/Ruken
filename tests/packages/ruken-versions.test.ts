import { afterEach, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ZIP_MAX_BYTES } from "../../packages/ruken/commands/games.js";
import { main } from "../../packages/ruken/cli.js";
import { PART_BYTES } from "../../src/features/gamefiles/uploads.ts";
import { MAX_GAME_BYTES } from "../../src/features/gamefiles/files-check.ts";

let folder: string | undefined;
afterEach(() => {
  if (folder) rmSync(folder, { recursive: true });
  folder = undefined;
});

const row = {
  number: 1,
  label: "1.1",
  name: "A new boss",
  size: "4 MB",
  days: 0,
  state: "live",
  ready: false,
  why: [],
};
const old = { ...row, number: 0, label: "1.0", name: null, days: 9, state: "before", ready: true };
const back = {
  ...row,
  number: 2,
  label: "1.2",
  name: "moss.zip",
  days: 1,
  state: "sentBack",
  why: ["The door is stuck."],
};
const game = { game: "pond", name: "Pond", state: "live", waitsForReview: false };

/** Runs a command against a Ruken that answers from `answer`, and gives what it said. */
async function run(
  argv: string[],
  answer: (request: { method: string; path: string; body: Uint8Array | null }) => object | "lost",
) {
  const said: string[] = [],
    asked: string[] = [];
  const ctx = {
    env: { RUKEN_URL: "https://example.test", RUKEN_KEY: "test-key" },
    interactive: false,
    raw() {},
    prompt: async () => "",
    sleep: async () => {},
    out: (line: string) => said.push(line),
    err: (line: string) => said.push(line),
    readFile: (file: string) => readFile(file),
    sizeOf: async (file: string) => (file === "huge.zip" ? ZIP_MAX_BYTES + 1 : (await stat(file)).size),
    fetch: async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname.replace("/api/v1/games/", ""),
        method = init.method!;
      asked.push(method + " " + path);
      const body = init.body ? new Uint8Array(await new Response(init.body).arrayBuffer()) : null,
        reply = answer({ method, path, body });
      if (reply === "lost") throw new Error("lost");
      return "problem" in reply ? Response.json(reply, { status: 400 }) : Response.json(reply);
    },
  };
  return { code: await main(argv, ctx as never), said, asked };
}

it("sends a .zip in parts, tries a lost part again, and says what comes next", async () => {
  folder = mkdtempSync(join(tmpdir(), "ruken-cli-"));
  const file = join(folder, "moss.zip"),
    bytes = new Uint8Array(PART_BYTES + 5).map((_, i) => i % 251);
  writeFileSync(file, bytes);
  const parts: Uint8Array[] = [];
  let lost = 1;
  const { code, said, asked } = await run(["files", "pond", file], ({ method, path, body }) => {
    if (path === "pond/zip") {
      expect(JSON.parse(new TextDecoder().decode(body!))).toEqual({ name: "moss.zip", size: bytes.length });
      return { id: "one", part: PART_BYTES };
    }
    if (method === "POST") return game;
    if (path.endsWith("/1") && lost--) return "lost";
    parts.push(body!);
    return { part: 0 };
  });
  expect(code, said.join("\n")).toBe(0);
  expect(new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer())).toEqual(bytes);
  expect(asked).toEqual([
    "POST pond/zip",
    "PUT pond/zip/one/0",
    "PUT pond/zip/one/1",
    "PUT pond/zip/one/1",
    "POST pond/zip/one",
  ]);
  expect(said.at(-2)).toContain("Sent. It starts.");
  expect(said.at(-1)).toContain("npx @ruken/cli update pond");
  expect(ZIP_MAX_BYTES).toBe(MAX_GAME_BYTES);
});

it("says why a .zip can't go, and still takes a project on GitHub", async () => {
  const none = () => {
    throw new Error("Nothing is asked of Ruken");
  };
  expect(await run(["files", "pond", "nowhere.zip"], none)).toMatchObject({
    code: 1,
    said: ["I can't find nowhere.zip."],
    asked: [],
  });
  expect((await run(["files", "pond", "huge.zip"], none)).said[0]).toContain("Games can be up to 500.0 MB");
  expect((await run(["files", "pond", "maker/moss.zip"], () => game)).asked).toEqual(["PATCH pond"]);
});

it("lists every version and gives players an older one again", async () => {
  const listed = await run(["versions", "pond"], () => ({ versions: [back, row, old] }));
  expect(listed.said).toEqual([
    "1.2 · moss.zip · sent back · 1 day ago · 4 MB",
    "  The door is stuck.",
    "1.1 · A new boss · players have this · today · 4 MB",
    "1.0 · you can go back to it · 9 days ago · 4 MB",
  ]);
  const used = await run(["versions", "use", "pond", "1.0"], ({ method, body }) => {
    if (method === "POST") expect(JSON.parse(new TextDecoder().decode(body!))).toEqual({ number: 0 });
    return { versions: [row, old] };
  });
  expect(used).toMatchObject({
    code: 0,
    said: ["Players have 1.0 again."],
    asked: ["GET pond/versions", "POST pond/versions"],
  });
  expect(await run(["versions", "use", "pond", "0"], () => ({ versions: [row, old] }))).toMatchObject({
    code: 1,
    asked: ["GET pond/versions"],
  });
  expect(
    (
      await run(["versions", "use", "pond", "1.0"], ({ method }) =>
        method === "GET" ? { versions: [row, old] } : { problem: "Not that one." },
      )
    ).said,
  ).toEqual(["Not that one."]);
});
