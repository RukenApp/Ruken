// Run from the encoder directory. Generate synthetic clips and inspect the actual HTTP response.
import assert from "node:assert/strict";
import { execFileSync, fork } from "node:child_process";
import { once } from "node:events";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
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
  return JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-show_frames",
        "-show_entries",
        "frame=media_type,key_frame,pts_time",
        "-of",
        "json",
        path,
      ],
      { encoding: "utf8" },
    ),
  );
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
  assert.deepEqual(
    pictures.filter(frame => frame.key_frame).map(frame => Number(frame.pts_time)),
    [0, 2, 4],
  );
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
    const long = (side * 16) / 9;
    ffmpeg(
      "-f",
      "lavfi",
      "-i",
      `testsrc2=size=${long}x${side}:rate=8`,
      ...(hasAudio ? ["-f", "lavfi", "-i", "sine=sample_rate=48000"] : []),
      "-t",
      "4.25",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-metadata",
      "title=private-fixture",
      "-metadata",
      "location=+12.3400+056.7800/",
      "-metadata:s:v",
      "handler_name=private-fixture",
      plain,
    );
    if (upright) ffmpeg("-display_rotation", "90", "-i", plain, "-c", "copy", turned);
    const response = await fetch(`http://127.0.0.1:${port}/encode`, {
      method: "POST",
      headers: { connection: "close", ...(look && { "x-look": "1" }) },
      body: readFileSync(upright ? turned : plain),
    });
    if (!response.ok) throw new Error(await response.text());
    rmSync(plain);
    if (upright) rmSync(turned);
    execFileSync("tar", ["-xz", "-C", dir], { input: Buffer.from(await response.arrayBuffer()) });
    const sizes = versionsFor(side, long).map(v => v.short);
    assert.deepEqual(
      readdirSync(dir).sort(),
      [...sizes.map(s => `${s}.mp4`), "poster.jpg", "facts.json", ...(look ? ["look"] : [])].sort(),
    );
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
      const other = Math.round((size * long) / side / 2) * 2;
      checkMp4(join(dir, `${size}.mp4`), upright ? size : other, upright ? other : size, hasAudio);
    }
    console.log(`Verified ${width}x${height} ${hasAudio ? "AAC" : "silent"}: ${sizes.join(", ")} + poster and facts`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The server finds this in place of ffmpeg. It writes down each run and its number, and hangs while the file `slow` is there.
const watch = mkdtempSync(join(tmpdir(), "watch-")),
  bin = join(watch, "bin"),
  work = join(watch, "work"),
  runs = join(watch, "runs"),
  slow = join(watch, "slow");
for (const dir of [bin, work]) mkdirSync(dir);
writeFileSync(
  join(bin, "ffmpeg"),
  `#!/bin/sh
echo "$$" >> "${runs}"
if [ -f "${slow}" ]; then exec sleep 600; fi
export PATH="${process.env.PATH ?? ""}"
exec ffmpeg "$@"
`,
);
chmodSync(join(bin, "ffmpeg"), 0o755);

/**
 * How long a file says it is.
 * @param {string} path
 */
const secondsOf = path =>
  Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], {
      encoding: "utf8",
    }),
  );
/**
 * Sends one as a fan clip, and says what came back and how often ffmpeg ran for it. Nothing of it may be left, neither a file nor a program.
 * @param {number} port
 * @param {Uint8Array<ArrayBuffer>} clip
 * @param {number} [limit]
 */
async function sendFan(port, clip, limit = 600_000) {
  rmSync(runs, { force: true });
  const response = await fetch(`http://127.0.0.1:${port}/encode`, {
    method: "POST",
    headers: { connection: "close", "x-look": "1", "x-limit-ms": String(limit) },
    body: clip,
  });
  const body = Buffer.from(await response.arrayBuffer()),
    ran = existsSync(runs) ? readFileSync(runs, "utf8").trim().split("\n").map(Number) : [];
  for (const pid of ran) assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
  // It cleans up once its answer has gone.
  for (let i = 0; i < 250 && readdirSync(work).length; i++) await sleep(20);
  assert.deepEqual(readdirSync(work), []);
  return { status: response.status, refused: response.headers.get("x-refused"), ran: ran.length, body };
}

/**
 * The limits of a fan clip: section 3.3 of the Slice 10a spec.
 * @param {number} port
 */
async function fanClips(port) {
  const dir = mkdtempSync(join(tmpdir(), "fan-")),
    source = join(dir, "source.mp4");
  /**
   * @param {number} seconds
   * @param {boolean} [still]
   */
  const made = (seconds, still = false) => {
    ffmpeg(
      "-f",
      "lavfi",
      "-i",
      still ? "color=size=320x180:rate=1" : "testsrc2=size=320x180:rate=8",
      ...(still ? [] : ["-f", "lavfi", "-i", "sine=sample_rate=48000"]),
      "-t",
      String(seconds),
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-metadata",
      "title=private-fixture",
      "-metadata",
      "location=+12.3400+056.7800/",
      "-metadata",
      "creation_time=2024-02-03T04:05:06Z",
      source,
    );
    return readFileSync(source);
  };
  /**
   * @param {string} refused
   * @param {number} ran
   */
  const no = (refused, ran) => ({ status: 422, refused, ran, body: Buffer.from(refused) });
  try {
    const good = made(20),
      { status, body, ran } = await sendFan(port, good);
    assert.deepEqual([status, ran], [200, 2]);
    execFileSync("tar", ["-xz", "-C", dir], { input: body });
    const facts = JSON.parse(readFileSync(join(dir, "facts.json"), "utf8")),
      measured = secondsOf(join(dir, "240.mp4")) * 1000;
    // The length is that of what plays, not of what came.
    assert.deepEqual(facts, {
      width: 320,
      height: 180,
      hasAudio: true,
      durationMs: Math.round(measured),
      sizes: [240],
    });
    assert(Math.abs(measured - 20_000) < 200);
    assert.equal(readdirSync(join(dir, "look")).length, 21);
    for (const name of ["240.mp4", "poster.jpg", "look/001.jpg", "look/sound.m4a"])
      for (const word of ["private-fixture", "+12.3400"]) assert(!readFileSync(join(dir, name)).includes(word));
    for (const name of ["240.mp4", "look/sound.m4a"]) {
      const { streams, format } = probe(join(dir, name));
      for (const { tags } of [format, ...streams]) assert.equal(tags?.creation_time, undefined);
    }

    assert.deepEqual(await sendFan(port, new TextEncoder().encode("This is no video.")), no("unreadable", 0));
    assert.deepEqual(await sendFan(port, made(14)), no("too_short", 0));
    // An hour of one still picture is small, and would keep the encoder busy for long.
    assert.deepEqual(await sendFan(port, made(3600, true)), no("too_long", 0));
    // This one says 30 seconds, and holds 5 minutes.
    // ffprobe can recover an MP4's length from its tracks. WebM has one Duration in milliseconds.
    const webm = join(dir, "long.webm");
    ffmpeg(
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=320x180:rate=2",
      "-t",
      "300",
      "-c:v",
      "libvpx",
      "-deadline",
      "realtime",
      webm,
    );
    assert.equal(secondsOf(webm), 300);
    const lies = readFileSync(webm),
      at = lies.indexOf(Buffer.from([0x44, 0x89, 0x88]));
    assert(at > 0);
    assert.equal(lies.readDoubleBE(at + 3), 300_000);
    lies.writeDoubleBE(30_000, at + 3);
    writeFileSync(webm, lies);
    assert.equal(secondsOf(webm), 30);
    assert.deepEqual(await sendFan(port, lies), no("too_long", 1));

    writeFileSync(slow, "");
    assert.deepEqual(await sendFan(port, good, 5000), no("too_slow", 1));
    rmSync(slow);
    assert.equal((await sendFan(port, good)).status, 200);
    console.log("Verified the limits of a fan clip");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Manual measurement only. Mount a local test recording read-only at /minute in the image and pass --minute
 * after `node --input-type=module -`. Count the files that stay after the look separately from the transfer.
 * @param {number} port
 */
async function minute(port) {
  const clip = readFileSync("/minute"),
    started = performance.now();
  const { status, body } = await sendFan(port, clip);
  const elapsedMs = Math.round(performance.now() - started);
  assert.equal(status, 200);
  const dir = mkdtempSync(join(tmpdir(), "minute-"));
  try {
    execFileSync("tar", ["-xz", "-C", dir], { input: body });
    const { durationMs } = JSON.parse(readFileSync(join(dir, "facts.json"), "utf8"));
    assert(Math.abs(durationMs - 60_000) <= 500);
    const kept = readdirSync(dir)
      .filter(name => name !== "look")
      .reduce((size, name) => size + statSync(join(dir, name)).size, 0);
    console.log({ durationMs, elapsedMs, originalBytes: clip.length, transferBytes: body.length, keptBytes: kept });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const server = fork("server.ts", [], {
  execArgv: [],
  env: { ...process.env, PORT: "0", TMPDIR: work, PATH: bin + delimiter + (process.env.PATH ?? "") },
});
const startup = new AbortController();
try {
  const [{ port }] = await Promise.race([
    once(server, "message", { signal: startup.signal }),
    once(server, "exit", { signal: startup.signal }).then(([code, signal]) => {
      throw new Error(`Encoder server exited before listening (code=${code}, signal=${signal})`);
    }),
  ]);
  startup.abort();
  if (process.argv.includes("--minute")) await minute(port);
  for (const side of [360, 720, 1080]) {
    for (const upright of [false, true]) await fixture(port, side, upright, true);
  }
  await fixture(port, 360, false, false);
  // A tall one, a wide one and a silent one, as our AI looks at them.
  await fixture(port, 720, true, true, true);
  await fixture(port, 720, false, true, true);
  await fixture(port, 360, false, false, true);
  // What stands in for ffmpeg is a shell script, and Windows runs none.
  if (process.platform !== "win32") await fanClips(port);
} finally {
  server.kill();
  rmSync(watch, { recursive: true, force: true });
}
