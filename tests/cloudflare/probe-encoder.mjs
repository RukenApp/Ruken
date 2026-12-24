// Run from the encoder directory. Generate synthetic clips and inspect the actual HTTP response.
import assert from "node:assert/strict";
import { execFileSync, fork } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// This harness runs on stdin in the image, where the encoder lives in the working directory.
const ladder = "./ladder.ts";
/** @type {typeof import("../../cloudflare/encoder/ladder.ts")} */
const { versionsFor } = await import(ladder);

/** @param {...string} args */
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-v", "error", "-y", ...args]);
/**
 * @typedef {{ codec_name: string, profile: string, pix_fmt: string, has_b_frames: number,
 *   start_pts: number, start_time: string, sample_rate: string, width: number, height: number,
 *   tags?: Record<string, string>, side_data_list?: { rotation?: number }[] }} Stream
 * @param {string} path
 * @returns {{streams: [Stream, Stream], format: {start_time: string, tags?: Record<string, string>},
 *   frames: { media_type: string, key_frame: number, pts_time: string }[]}}
 */
function probe(path) {
  return JSON.parse(execFileSync("ffprobe", [
    "-v", "error", "-show_streams", "-show_format", "-show_frames",
    "-show_entries", "frame=media_type,key_frame,pts_time", "-of", "json", path,
  ], { encoding: "utf8" }));
}

/**
 * @param {string} path
 * @param {number} width
 * @param {number} height
 * @param {boolean} hasAudio
 */
function checkMp4(path, width, height, hasAudio) {
  const bytes = readFileSync(path);
  assert(bytes.indexOf("moov") > 0 && bytes.indexOf("moov") < bytes.indexOf("mdat"));
  const { streams, format, frames } = probe(path);
  const [video, audio] = streams;
  assert.equal(streams.length, hasAudio ? 2 : 1);
  assert.equal(video.codec_name, "h264");
  assert.equal(video.profile, "Main");
  assert.equal(video.pix_fmt, "yuv420p");
  assert.equal(video.has_b_frames, 0);
  assert.equal(Number(format.start_time), 0);
  assert.equal(video.start_pts, 0);
  assert.equal(Number(video.start_time), 0);
  if (hasAudio) {
    assert.equal(audio.codec_name, "aac");
    assert(Math.abs(Number(audio.start_time)) <= 1024 / Number(audio.sample_rate));
  }
  const pictures = frames.filter(frame => frame.media_type === "video");
  assert.equal(pictures[0]?.key_frame, 1);
  assert.deepEqual(pictures.filter(frame => frame.key_frame).map(frame => Number(frame.pts_time)), [0, 2, 4]);
  assert.deepEqual([video.width, video.height], [width, height]);
  assert.equal(video.tags?.rotate, undefined);
  assert(!video.side_data_list?.some(data => data.rotation !== undefined));
  assert(!JSON.stringify([format.tags, ...streams.map(s => s.tags)]).includes("private-fixture"));
  assert.equal(format.tags?.location, undefined);
}

/**
 * What our AI looks at: one still for each second begun, and the sound. Neither says when, where or with what it was made.
 * @param {string} dir
 * @param {boolean} upright
 * @param {boolean} hasAudio
 */
function checkLook(dir, upright, hasAudio) {
  const stills = ["001.jpg", "002.jpg", "003.jpg", "004.jpg", "005.jpg"];
  assert.deepEqual(readdirSync(dir).sort(), [...stills, ...(hasAudio ? ["sound.m4a"] : [])]);
  const seen = stills.map(name => readFileSync(join(dir, name)));
  // The clip counts up as it plays, so no two of them are the same.
  assert.equal(new Set(seen.map(bytes => bytes.toString("base64"))).size, stills.length);
  for (const name of readdirSync(dir)) {
    const bytes = readFileSync(join(dir, name));
    for (const word of ["private-fixture", "+12.3400", "Exif"]) assert(!bytes.includes(word));
  }
  for (const name of stills) {
    const still = probe(join(dir, name)).streams[0];
    assert.equal(still.codec_name, "mjpeg");
    // Both kinds are 16 to 9, so the short side is 243, made even.
    const [short, long] = upright ? [still.width, still.height] : [still.height, still.width];
    assert.equal(long, 432);
    assert(Math.abs(short - 243) <= 1);
  }
  if (!hasAudio) return;
  const { streams } = probe(join(dir, "sound.m4a"));
  assert.equal(streams.length, 1);
  assert.deepEqual([streams[0].codec_name, streams[0].sample_rate], ["aac", "16000"]);
}

/**
 * @param {number} port
 * @param {number} side
 * @param {boolean} upright
 * @param {boolean} hasAudio
 * @param {boolean} [look]
 */
async function fixture(port, side, upright, hasAudio, look = false) {
  const dir = mkdtempSync(join(tmpdir(), "probe-"));
  try {
    const plain = join(dir, "source.mp4");
    const turned = join(dir, "turned.mp4");
    const long = side * 16 / 9;
    ffmpeg("-f", "lavfi", "-i", `testsrc2=size=${long}x${side}:rate=8`,
      ...(hasAudio ? ["-f", "lavfi", "-i", "sine=sample_rate=48000"] : []),
      "-t", "4.25", "-c:v", "libx264", "-preset", "ultrafast",
      "-metadata", "title=private-fixture", "-metadata", "location=+12.3400+056.7800/",
      "-metadata:s:v", "handler_name=private-fixture", plain);
    if (upright) ffmpeg("-display_rotation", "90", "-i", plain, "-c", "copy", turned);
    const response = await fetch(`http://127.0.0.1:${port}/encode`, {
      method: "POST", headers: { connection: "close", ...(look && { "x-look": "1" }) }, body: readFileSync(upright ? turned : plain),
    });
    if (!response.ok) throw new Error(await response.text());
    rmSync(plain);
    if (upright) rmSync(turned);
    execFileSync("tar", ["-xz", "-C", dir], { input: Buffer.from(await response.arrayBuffer()) });
    const sizes = versionsFor(side, long).map(v => v.short);
    assert.deepEqual(readdirSync(dir).sort(), [...sizes.map(s => `${s}.mp4`), "poster.jpg", "facts.json", ...(look ? ["look"] : [])].sort());
    if (look) checkLook(join(dir, "look"), upright, hasAudio);
    const width = upright ? side : long;
    const height = upright ? long : side;
    const facts = JSON.parse(readFileSync(join(dir, "facts.json"), "utf8"));
    assert.deepEqual(facts, { width, height, hasAudio, durationMs: 4250, sizes });
    const poster = probe(join(dir, "poster.jpg")).streams[0];
    assert.equal(poster.codec_name, "mjpeg");
    assert.equal(Math.min(poster.width, poster.height), Math.min(side, 720));
    assert.equal(poster.width < poster.height, upright);
    for (const size of sizes) {
      const other = Math.round(size * long / side / 2) * 2;
      checkMp4(join(dir, `${size}.mp4`), upright ? size : other, upright ? other : size, hasAudio);
    }
    console.log(`Verified ${width}x${height} ${hasAudio ? "AAC" : "silent"}: ${sizes.join(", ")} + poster and facts`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const server = fork("server.ts", [], { execArgv: [], env: { ...process.env, PORT: "0" } });
const startup = new AbortController();
try {
  const [{ port }] = await Promise.race([
    once(server, "message", { signal: startup.signal }),
    once(server, "exit", { signal: startup.signal }).then(([code, signal]) => {
      throw new Error(`Encoder server exited before listening (code=${code}, signal=${signal})`);
    }),
  ]);
  startup.abort();
  for (const side of [360, 720, 1080]) {
    for (const upright of [false, true]) await fixture(port, side, upright, true);
  }
  await fixture(port, 360, false, false);
  // A tall one, a wide one and a silent one, as our AI looks at them.
  await fixture(port, 720, true, true, true);
  await fixture(port, 720, false, true, true);
  await fixture(port, 360, false, false, true);
} finally {
  server.kill();
}
