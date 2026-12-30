import { expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../../packages/ruken/cli.js";

const game = {
  game: "moon-run",
  name: "Moon Run",
  words: "Live",
  state: "live",
  oneLine: "Run home",
  rating: "12+",
  heldRating: "16+",
  playerCount: true,
  files: { repo: "maker/moon", branch: "main", folder: "dist" },
  websites: ["example.org"],
  videos: { upright: { added: true }, wide: { added: true, waitsForReview: true } },
  toFix: [{ title: "Name", words: "Try a different name." }],
  next: "line",
  waitsForReview: true,
};
const person = { handle: "player.one", key: "test-key" };
const commands: [string, ...object[]][] = [
  ["sign-in", { code: "ABCD-EFGH", deviceSecret: "example" }, person],
  ["whoami", person],
  ["account"],
  ["games", { games: [game] }],
  ["game moon-run", game],
  ["new Moon Run", game],
  ["set moon-run name Moon Run", game],
  ["set moon-run line Run home", game],
  ["set moon-run age 12", game],
  ["set moon-run age 18 --marks gore,drugs", game],
  ["set moon-run marks none", game],
  ["set moon-run websites example.org", game],
  ["files moon-run maker/moon", game],
  ["files moon-run maker/moon --branch main --folder dist", game],
  ["video moon-run upright run.mp4", game],
  ["video moon-run wide run.webm", game],
  ["keep-old moon-run age", game],
  ["keep-old moon-run upright", game],
  ["keep-old moon-run wide", game],
  ["agree moon-run", { version: "4", points: [{ number: 1, title: "One.", body: "Example." }] }, { agreed: true }],
  ["send moon-run", game],
  ["update moon-run", game],
  ["player-count moon-run off", game],
  ["player-count moon-run on", game],
  ["take-off moon-run", game, game],
  ["put-back moon-run", game],
  ["delete-files moon-run", game, game],
  ["throw-away moon-run", game, game],
  ["github", { connected: true, repos: 1 }],
  ["github connect", { connected: false }, { connected: true, repos: 1 }],
  ["repos", { repos: [{ repo: "maker/moon", defaultBranch: "main" }] }],
  ["branches maker/moon", { repo: "maker/moon", branches: ["main", "test"] }],
  ["sign-out", {}],
];

it("keeps the pinned V1 commands' requests, prompts and printed words", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ruken-golden-"));
  const records = [];
  const requests: object[] = [];
  let replies: object[] = [];
  let headers: HeadersInit | undefined;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname, search } = new URL(request.url);
      requests.push({
        method: request.method,
        path: pathname + search,
        headers,
        body: Buffer.from(await request.arrayBuffer()).toString("latin1"),
      });
      return Response.json(replies.shift() ?? null);
    },
  });
  try {
    for (const [command, ...answers] of commands) {
      replies = answers;
      const output: object[] = [];
      const bytes = new Uint8Array([0, 255, 1, 42]);
      const code = await main(command.split(" "), {
        env: { RUKEN_URL: "http://localhost", RUKEN_KEY_FILE: join(dir, "key"), RUKEN_NO_BROWSER: "1" },
        fetch: Object.assign(
          (input: RequestInfo | URL, init?: RequestInit) => {
            // Capture only the CLI's headers, before the transport adds its own.
            headers = init?.headers;
            if (new URL(String(input)).origin !== "http://localhost") throw new Error("Unexpected CLI origin");
            return fetch(String(input).replace("http://localhost", "http://127.0.0.1:" + server.port), init);
          },
          { preconnect: fetch.preconnect },
        ),
        computerName: () => "Laptop",
        interactive: false,
        sleep: async () => {},
        readFile: async () => bytes,
        sizeOf: async () => bytes.length,
        out: (line: string) => output.push({ out: line }),
        err: (line: string) => output.push({ err: line }),
        raw: (text: string) => output.push({ raw: text }),
        prompt: async (prompt: string) => {
          output.push({ prompt });
          return command.startsWith("agree") ? "yes" : game.game;
        },
      });
      expect(code, command).toBe(0);
      expect(replies, command).toHaveLength(0);
      records.push({ command, requests: requests.splice(0), output });
    }
    expect(records).toEqual(await Bun.file("tests/packages/v1-golden.json").json());
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
});
