import { expect, it, spyOn } from "bun:test";
import { fakeGitHub, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import { MAX_MAKER_BYTES, pullGame, type GameFilesRepository } from "../../../src/features/gamefiles/gamefiles.ts";
import { clearedHeld, GameError } from "../../../src/features/games/games.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { headerFor } from "../../support/tar.ts";

// Generate a real, highly compressible archive without constructing a 500 MB test buffer.
function largeArchive(count: number, size: number, mismatch = "", first = "0.js") {
  const block = new Uint8Array(1_000_000);
  const padding = new Uint8Array((512 - (size % 512)) % 512);
  function* parts() {
    for (let i = 0; i < count; i++) {
      yield headerFor("top/" + (i ? i + ".js" : first), size, "0").slice();
      for (let offset = 0; offset < size; offset += block.length) yield block.subarray(0, size - offset);
      yield padding;
    }
    if (mismatch === "short") return;
    const path = mismatch === "path" ? "top/other" : "top/index.html";
    yield headerFor(path, mismatch === "size" ? 2 : 1, "0").slice();
    yield new Uint8Array(512);
    if (mismatch === "extra") yield headerFor("top/extra", 0, "0").slice();
    yield new Uint8Array(1536);
  }
  const data = parts();
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      const part = data.next();
      if (part.done) controller.close();
      else controller.enqueue(part.value);
    },
  }).pipeThrough(new CompressionStream("gzip"));
}

const game = {
  id: "g",
  publicId: "testorbit2",
  repoFullName: sampleRepo,
  repoBranch: "main",
  repoFolder: "",
  makerUserId: "owner",
  connectHosts: [],
  playsOffline: true,
  changedAt: null,
  ...clearedHeld,
};

function fixture(count: number, size: number, first?: string) {
  const events: string[] = [];
  let flags: string[] = [];
  let refused = "";
  const repository: Pick<GameFilesRepository, "installation" | "withPull" | "mayCopy" | "gamesOf"> = {
    mayCopy: async () => true,
    gamesOf: async () => ["testorbit2", "testother2"],
    async installation() {
      return 1n;
    },
    withPull(_, __, work) {
      events.push("transaction");
      return work({
        async refuse(problem) {
          refused = problem;
        },
        async land(_, __, scan) {
          flags = scan.flags;
        },
      });
    },
  };
  const github = fakeGitHub();
  const commits = spyOn(github, "commitOf");
  const tarballs = spyOn(github, "tarball").mockImplementation(async () => {
    events.push("download");
    return largeArchive(count, size, "", first);
  });
  const files = new MemoryFileStore();
  const puts = spyOn(files, "put").mockImplementation(async () => {
    events.push("put");
  });
  const streams = spyOn(files, "putStream").mockImplementation(async (_, body, bytes) => {
    const reader = body.getReader();
    let received = 0;
    let largest = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      received += chunk.value.length;
      largest = Math.max(largest, chunk.value.length);
    }
    expect(received).toBe(bytes);
    expect(largest).toBeLessThanOrEqual(64 * 1024);
    events.push("stream");
  });
  return {
    run: () => pullGame({ repository, github, files }, game),
    events,
    commits,
    tarballs,
    puts,
    streams,
    files,
    flags: () => flags,
    refused: () => refused,
  };
}

it("writes nothing once all of a maker's games are as big as they may be together", async () => {
  const test = fixture(1, 10);
  spyOn(test.files, "measure").mockImplementation(async folder => ({
    bytes: folder === "files/testother2/" ? MAX_MAKER_BYTES - 10 : 0,
    newest: null,
  }));
  await expect(test.run()).rejects.toMatchObject({ status: 400 });
  expect(test.refused()).toContain("Your games take up all the room you have on Ruken, which is 20,000 MB.");
  expect(test.events).toEqual(["download", "transaction"]);
});

it("buffers exactly 8 MB and downloads once", async () => {
  const test = fixture(1, 7_999_999);
  expect(await test.run()).toMatchObject({ totalBytes: 8_000_000, fileCount: 2 });
  expect(test.events).toEqual(["download", "put", "put", "transaction"]);
  expect(test.puts.mock.calls.map(([, bytes]) => bytes.length)).toEqual([7_999_999, 1]);
});

it("refuses 500 MB plus one byte after one download without staging or uploading", async () => {
  const test = fixture(10, 50_000_000);
  await expect(test.run()).rejects.toThrow("501 MB");
  expect(test.refused()).toBe("Your game's files add up to 501 MB. The most Ruken takes is 500 MB.");
  expect(test.events).toEqual(["download", "transaction"]);
  expect(test.puts).not.toHaveBeenCalled();
  expect(test.streams).not.toHaveBeenCalled();
}, 60_000);

it("streams a second copy of the same commit before the only transaction, including a 50 MB file", async () => {
  const test = fixture(1, 50_000_000);
  const pull = await test.run();
  expect(pull).toMatchObject({ totalBytes: 50_000_001, fileCount: 2 });
  expect(test.commits).toHaveBeenCalledTimes(1);
  expect(test.tarballs.mock.calls).toEqual(Array(2).fill([sampleRepo, pull.commitSha, 1n]));
  expect(test.events).toEqual(["download", "download", "stream", "stream", "transaction"]);
  expect(test.flags()).toEqual(["scan_incomplete"]);
}, 60_000);

it("discards the entire buffer when the last byte takes the archive over 8 MB", async () => {
  const test = fixture(2, 4_000_000);
  await test.run();
  expect(test.events).toEqual(["download", "download", "stream", "stream", "stream", "transaction"]);
});

it.each(["path", "size", "short", "extra"])("cleans partial uploads on a second-pass %s mismatch", async mismatch => {
  const test = fixture(1, 8_000_000);
  const cleanup = spyOn(test.files, "deleteAll");
  test.tarballs
    .mockImplementationOnce(async () => largeArchive(1, 8_000_000))
    .mockImplementationOnce(async () => largeArchive(1, 8_000_000, mismatch));
  await expect(test.run()).rejects.toMatchObject({ status: 503 });
  expect(test.events).not.toContain("transaction");
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(test.streams.mock.calls[0]![0]).toBe(cleanup.mock.calls[0]![0] + "0.js");
});

it("preserves the original GameError when bucket cleanup fails", async () => {
  const test = fixture(1, 1);
  const failure = new GameError("original", 409);
  test.puts.mockRejectedValueOnce(failure);
  const cleanup = spyOn(test.files, "deleteAll").mockRejectedValueOnce(new Error("cleanup"));
  await expect(test.run()).rejects.toBe(failure);
  expect(cleanup).toHaveBeenCalledTimes(1);
});

// Everything after the big file is left out of the check, so it must never pass by what came before it.
it("refuses a file over 200 MB whatever game it is in", async () => {
  const test = fixture(1, 200_000_001);
  await expect(test.run()).rejects.toThrow("0.js is 201 MB. The biggest single file Ruken takes is 50 MB.");
  expect(test.events).toEqual(["download", "transaction"]);
}, 60_000);

it("takes an Unreal engine of 140 MB, and every file after it", async () => {
  const engine = "Moss/Binaries/Wasm/Moss.wasm",
    test = fixture(1, 140_000_000, engine);
  expect(await test.run()).toMatchObject({ totalBytes: 140_000_001, fileCount: 2 });
  expect(test.streams.mock.calls.map(([key]) => key.split("/").slice(3).join("/"))).toEqual([engine, "index.html"]);
}, 60_000);
