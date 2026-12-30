import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { clipLength } from "../../../src/features/games/clip-length.ts";
import { clipFormat, pictureInfo, storePicture } from "../../../src/features/games/games.ts";
import { uploadBytes } from "../../../src/features/games/media.ts";
import type { MakerGame } from "../../../src/features/games/ports.ts";
import { POST as job } from "../../../src/routes/jobs/encode-clips/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { JFIF, join, jpegFile, segment } from "../../support/picture-files.ts";

it("measures the real MP4 track, enforces both ends and falls back to a fragment duration", () => {
  const bytes = readFileSync("src/stories/clips/tall.mp4");
  expect(clipLength(bytes)).toEqual({ width: 360, height: 640, durationMs: 3000, hasAudio: true });
  const at = bytes.indexOf("mvhd") + 20;
  for (const ms of [15000, 60000]) {
    bytes.writeUInt32BE(ms, at);
    expect(clipFormat("video/mp4", bytes)).toBe("mp4");
    expect(clipFormat("video/quicktime", bytes)).toBe("mov");
  }
  for (const ms of [14999, 60001, 100000]) {
    bytes.writeUInt32BE(ms, at);
    expect(() => clipFormat("video/mp4", bytes)).toThrow("Clips are 15 to 60 seconds");
  }
  expect(() => clipFormat("video/mp4", bytes)).toThrow("1 minute 40 seconds");
  expect(() => clipFormat("video/webm", bytes)).toThrow("doesn't look like a video");
  expect(() => clipFormat("video/mp4", bytes.subarray(0, 80))).toThrow("doesn't look like a video");
  bytes.writeUInt32BE(0, at);
  const moov = bytes.indexOf("moov") - 4;
  const end = moov + bytes.readUInt32BE(moov);
  const fragment = Buffer.from("000000186d766578000000106d6568640000000000004e20", "hex");
  bytes.writeUInt32BE(end - moov + fragment.length, moov);
  expect(clipLength(Buffer.concat([bytes.subarray(0, end), fragment]))?.durationMs).toBe(20000);
});

const webm = Buffer.from(
  "1a45dfa38018538067ff1549a966922ad7b1830f424044898840cd4c00000000001654ae6b8cae8ae088b0820500ba8202d0",
  "hex",
);

it("accepts MIME parameters and mixed case without bypassing container checks", () => {
  expect(clipFormat(" Video/WebM ; codecs=vp9", webm)).toBe("webm");
  expect(() => clipFormat("VIDEO/MP4; codecs=vp9", webm)).toThrow("doesn't look like a video");
  expect(() => clipFormat("VIDEO/WEBM; codecs=vp9", webm.subarray(0, 10))).toThrow("doesn't look like a video");
});

it("rejects a nested WebM size that borrows bytes from the next element", () => {
  // A Void inside Info lacks its size or the last size byte. The next element starts with 0xff.
  for (const tail of ["1549a96681ecff80", "1549a96682ec7fff80"])
    expect(clipLength(Buffer.concat([webm, Buffer.from(tail, "hex")]))).toBeNull();
});

it("reads WebM duration with its timecode scale and video dimensions, refusing truncated elements", () => {
  const bytes = webm;
  expect(clipLength(bytes)).toMatchObject({ width: 1280, height: 720, durationMs: 15000 });
  expect(clipFormat("video/webm", bytes)).toBe("webm");
  for (let i = 0; i < bytes.length; i++) expect(clipLength(bytes.subarray(0, i))).toBeNull();
});

it("reads PNG, JPEG and WebP headers and refuses small, malformed or oversized images", () => {
  for (const hex of [
    "89504e470d0a1a0a0000000d494844520000028000000300",
    "ffd8ffe000041111ffc2000b080300028001011100",
    "524946461600000057454250565038580a000000000000007f0200ff0200",
  ])
    expect(pictureInfo(Buffer.from(hex, "hex"))).toMatchObject({ width: 640, height: 768 });
  expect(() => pictureInfo(readFileSync("src/stories/clips/ladder/tall/poster.jpg"))).toThrow("640");
  expect(() => pictureInfo(new Uint8Array(24))).toThrow("PNG");
});

it("stores no picture or banner over 5 MB, and reads its size where no words can hold a false one", async () => {
  const files = new MemoryFileStore(),
    stored: unknown[] = [];
  const store = (bytes: Uint8Array, banner = false) =>
    storePicture(
      files,
      { publicId: "abcdefghij" } as MakerGame,
      bytes,
      () => "0123456789abcdef",
      async row => {
        stored.push(row);
      },
      banner,
    );
  for (const banner of [false, true]) await expect(store(new Uint8Array(5_000_001), banner)).rejects.toThrow("5 MB");
  // A mark that isn't a part, and then a comment with a second size in it.
  const says = (width: number, height: number, real: { width: number; height: number }) =>
    jpegFile({
      ...real,
      before: [
        JFIF,
        [0xff, 0xd0, 0, 8],
        segment(
          0xfe,
          join([1, 2], segment(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 0x11, 0])),
        ),
      ],
    });
  await expect(store(says(1280, 720, { width: 100, height: 100 }))).rejects.toThrow("640");
  await expect(store(says(1280, 720, { width: 640, height: 640 }), true)).rejects.toThrow("1200");
  expect(stored).toEqual([]);
  await store(says(100, 100, { width: 1280, height: 720 }));
  expect(stored).toMatchObject([{ width: 1280, height: 720, bytes: jpegFile().length }]);
});

it("refuses absent or excessive lengths without consuming either upload body", async () => {
  for (const limit of [5_000_000, 30_000_000])
    for (const status of [411, 413]) {
      const headers = new Headers();
      if (status === 413) headers.set("content-length", String(limit + 1));
      const request = new Request("https://ruken.test", { method: "POST", headers, body: "x" });
      await expect(uploadBytes(request, limit, () => "large")).rejects.toMatchObject({ status });
      expect(request.bodyUsed).toBe(false);
    }
});

it("hides the encoder job without the bearer secret", async () => {
  const request = new Request("https://ruken.test/jobs/encode-clips", { method: "POST" });
  expect((await job({ request, locals: { root: { jobs: { secret: "test" } } } } as never)).status).toBe(404);
});
