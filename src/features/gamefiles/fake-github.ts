import { readFileSync } from "node:fs";
import type { GitHub, GitHubConnect } from "./ports.ts";

export const sampleRepo = "preview-maker/sample-game";
export const outsideRepo = "preview-maker/star-quest";
const missingRepo = "preview-maker/unfinished";
const games = [sampleRepo, outsideRepo, missingRepo];
export const previewConnection = {
  installationId: 1n,
  accountLogin: "preview-maker",
  repositories: games.map(fullName => ({ fullName, defaultBranch: "main" })),
};

export function previewFile(repo: string) {
  if (!games.includes(repo)) throw new Error("Unknown preview repository");
  const path = repo === missingRepo ? "start.html" : "index.html";
  const html = repo === outsideRepo ? starCatch + "<!-- https://outside.example/ -->" : starCatch;
  return { path, bytes: new TextEncoder().encode(html) };
}

function archive(repo: string) {
  const { path, bytes } = previewFile(repo);
  const header = new Uint8Array(512);
  const write = (offset: number, value: string) => header.set(new TextEncoder().encode(value), offset);
  write(0, "preview/" + path);
  write(124, bytes.length.toString(8).padStart(11, "0"));
  write(148, "        0");
  write(257, "ustar");
  write(
    148,
    header
      .reduce((sum, n) => sum + n, 0)
      .toString(8)
      .padStart(6, "0") + "\0 ",
  );
  const end = new Uint8Array(1024 + ((512 - (bytes.length % 512)) % 512));
  return new Blob([header, bytes, end]).stream().pipeThrough(new CompressionStream("gzip"));
}

export function fakeGitHub(): GitHub & GitHubConnect {
  return {
    address: state => "/make/github/callback?code=preview&state=" + encodeURIComponent(state),
    async connectionOf(code) {
      if (code !== "preview") throw new Error("Invalid preview code");
      return [previewConnection];
    },
    async installationOf(repo) {
      return games.includes(repo) ? previewConnection.installationId : null;
    },
    async branchesOf(repo) {
      return games.includes(repo) ? ["main"] : [];
    },
    async commitOf(repo, branch) {
      if (!games.includes(repo) || (branch && branch !== "main")) throw new Error("Unknown preview branch");
      return {
        sha: (games.indexOf(repo) + 1).toString().repeat(40),
        title: "Faster loading and a new boss",
        at: "2026-12-01T17:00:00Z",
      };
    },
    async tarball(repo) {
      return archive(repo);
    },
  };
}

// Vite embeds the exact fixture that the local gate, preview seed and Bun tests play.
function readSample() {
  try {
    const games = import.meta.glob<string>("../../../tests/support/sample-game/index.html", {
      eager: true,
      query: "?raw",
      import: "default",
    });
    const kits = import.meta.glob<string>("../../../static/kit.js", { eager: true, query: "?raw", import: "default" });
    return { html: Object.values(games)[0]!, kit: Object.values(kits)[0]! };
  } catch {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
    return { html: read("../../../tests/support/sample-game/index.html"), kit: read("../../../static/kit.js") };
  }
}
const sample = readSample();
// The sample has the script line a maker writes. Previews and tests play this branch's kit, not the live one.
const starCatch = sample.html.replace(
  '<script src="https://ruken.io/kit.js"></script>',
  () => `<script>${sample.kit}</script>`,
);
