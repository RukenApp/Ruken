import { expect, it } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { FAN_CLIP, ffmpegArgs, lookArgs, REFUSALS, versionsFor, VERSIONS } from "../../cloudflare/encoder/ladder.ts";
import { CLIP_LEAST_MS, CLIP_MOST_MS } from "../../src/features/creators/limits.ts";
import { CLIP_FAILED } from "../../src/features/creators/states.ts";

it("always makes 240, and caps the rest at the source short side", () => {
  for (const [side, count] of [
    [199, 1],
    [359, 1],
    [360, 2],
    [480, 3],
    [719, 3],
    [720, 4],
    [1080, 5],
    [2160, 5],
  ] as const) {
    expect(versionsFor(side, 3840)).toEqual(VERSIONS.slice(0, count));
    expect(versionsFor(3840, side)).toEqual(VERSIONS.slice(0, count));
  }
});

const argsFor = (width: number, hasAudio: boolean) =>
  ffmpegArgs({ input: "in", outDir: "out", width, height: 1920, hasAudio });

it("uses V1 rates, buffer limits and mono only on the smallest version", () => {
  const args = argsFor(1080, true);
  const values = (flag: string) => args.flatMap((arg, i) => (arg === flag ? [args[i + 1]] : []));
  expect(VERSIONS.map(v => v.short)).toEqual([240, 360, 480, 720, 1080]);
  expect(values("-b:v")).toEqual(["250k", "600k", "1000k", "2500k", "4500k"]);
  expect(values("-maxrate")).toEqual(["275k", "660k", "1100k", "2750k", "4950k"]);
  expect(values("-bufsize")).toEqual(["500k", "1200k", "2000k", "5000k", "9000k"]);
  expect(values("-b:a")).toEqual(["48k", "96k", "96k", "128k", "128k"]);
  expect(values("-ac")).toEqual(["1"]);
  expect(args.indexOf("-ac")).toBeLessThan(args.indexOf("out/240.mp4"));
  expect(argsFor(360, false)).not.toContain("0:a:0");
});

it("cuts each size of a fan clip a little after the most it may have, and changes nothing else, and nothing of a maker's", () => {
  const clip = { input: "in", outDir: "out", width: 1080, height: 1920, hasAudio: true },
    whole = ffmpegArgs(clip),
    cut = ffmpegArgs({ ...clip, cutSeconds: FAN_CLIP.cutSeconds });
  const isCut = (at: number) => cut[at] === "-t" && cut[at + 1] === "61";
  expect(whole).not.toContain("-t");
  expect(cut.filter((_, at) => !isCut(at) && !isCut(at - 1))).toEqual(whole);
  // One for each size, and before its name, as what comes after belongs to the next.
  const parts = cut.join(" ").split(".mp4");
  expect(parts.map(part => part.split(" -t 61 ").length - 1)).toEqual([1, 1, 1, 1, 1, 0]);
});

it("holds a fan clip to the length that its creator reads and its row takes, and has their words for a no", () => {
  expect(FAN_CLIP).toMatchObject({ leastMs: CLIP_LEAST_MS, mostMs: CLIP_MOST_MS });
  expect(FAN_CLIP.cutSeconds * 1000).toBeGreaterThan(CLIP_MOST_MS);
  expect([...REFUSALS, "ours"].sort()).toEqual([...CLIP_FAILED].sort());
});

it("rounds the long side to even and caps the first-frame poster at an even 720 or smaller", () => {
  for (const [width, short] of [
    [199, 198],
    [361, 360],
    [1081, 720],
  ] as const) {
    const args = argsFor(width, false);
    const poster = args.slice(args.lastIndexOf("-vf"));
    expect(poster[1]).toContain(`-2,${short}`);
    expect(poster[poster.indexOf("-frames:v") + 1]).toBe("1");
    expect(poster.at(-1)).toBe("out/poster.jpg");
  }
});

it("takes stills and the sound of no more than a clip may have, and asks a silent clip for no sound", () => {
  const loud = lookArgs({ input: "in", outDir: "out", hasAudio: true }),
    silent = lookArgs({ input: "in", outDir: "out", hasAudio: false });
  expect([loud.filter(arg => arg.startsWith("out/")), silent.filter(arg => arg.startsWith("out/"))]).toEqual([
    ["out/%03d.jpg", "out/sound.m4a"],
    ["out/%03d.jpg"],
  ]);
  expect([loud[loud.indexOf("-frames:v") + 1], loud[loud.indexOf("-t") + 1]]).toEqual(["61", "61"]);
  expect(silent).not.toContain("0:a:0");
});

const docker = spawnSync("docker", ["info"], { stdio: "ignore", timeout: 5_000 }).status === 0;
const local = ["ffmpeg", "ffprobe"].every(tool => spawnSync(tool, ["-version"]).status === 0);

// The same Node harness runs beside server.ts in the image or on a developer machine.
it.skipIf(!docker && !local)(
  "probes every MP4, poster and facts file from the encoder",
  () => {
    const input = readFileSync("tests/cloudflare/probe-encoder.mjs");
    const node = ["node", "--input-type=module"];
    const options = { input, stdio: ["pipe", "inherit", "inherit"] as ["pipe", "inherit", "inherit"] };
    if (docker) {
      const image = execFileSync("docker", ["build", "-q", "cloudflare/encoder"], { encoding: "utf8" }).trim();
      execFileSync("docker", ["run", "--rm", "-i", "--platform", "linux/amd64", image, ...node], options);
    } else {
      execFileSync("node", node.slice(1), { ...options, cwd: "cloudflare/encoder" });
    }
  },
  600_000,
);
