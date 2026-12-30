// The encoder: a small web server in the Container, with ffmpeg beside it. Node runs it as it is (it strips the types). It is asked over the Container's port only
// (its Durable Object in cloudflare/worker.js), never from the internet. One request is one clip: the original's bytes
// in, a gzipped tar of its MP4s, poster and facts out (ladder.ts), and what our AI looks at when it is asked for. It keeps nothing between requests.
// A fan clip comes with `x-limit-ms`, and only that one is measured, cut and stopped: section 3.3 of the Slice 10a spec. A refusal says why in `x-refused`.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { FAN_CLIP, ffmpegArgs, lookArgs, versionsFor, type Refusal } from "./ladder.ts";

const PORT = Number(process.env.PORT ?? 8080);

/** Thrown for a fan clip that no second try would help. */
class Refused extends Error {
  readonly why: Refusal;
  constructor(why: Refusal) {
    super(why);
    this.why = why;
  }
}

/**
 * Runs a program and answers its standard output, or throws with the end of what it wrote to standard error. Once `signal` says stop, it is
 * killed whatever it is doing, and this throws only after it is gone.
 */
function run(program: string, args: string[], signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { signal, killSignal: "SIGKILL" });
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (err += chunk.toString()));
    // One that never started has no number. Any other still has to close.
    child.on("error", problem => {
      if (child.pid === undefined) reject(problem);
    });
    child.on("close", code => {
      if (code === 0) resolve(out);
      else reject(new Error(`${program} stopped (${String(code)}): ${err.slice(-500)}`));
    });
  });
}

interface Probe {
  streams: { codec_type: string; width?: number; height?: number; side_data_list?: { rotation?: number }[] }[];
  format: { duration: string };
}

/** The original's size and whether it has sound, from ffprobe. */
async function describe(
  input: string,
  signal?: AbortSignal,
): Promise<{ width: number; height: number; hasAudio: boolean; durationMs: number; sizes: number[] }> {
  const probe = JSON.parse(
    await run(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "stream=codec_type,width,height:stream_side_data=rotation:format=duration",
        "-of",
        "json",
        input,
      ],
      signal,
    ),
  ) as Probe;
  const video = probe.streams.find(stream => stream.codec_type === "video");
  if (video?.width === undefined || video.height === undefined) throw new Error("The file has no video.");
  const hasAudio = probe.streams.some(stream => stream.codec_type === "audio");
  const rotation = video.side_data_list?.find(data => data.rotation !== undefined)?.rotation ?? 0;
  const [width, height] = Math.abs(rotation) % 180 === 90 ? [video.height, video.width] : [video.width, video.height];
  const durationMs = Math.round(Number(probe.format.duration) * 1000);
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) throw new Error("Missing clip duration.");
  return { width, height, durationMs, hasAudio, sizes: versionsFor(width, height).map(v => v.short) };
}

/**
 * A maker's clip plays without them. So when they can't be made there are none, and the rest is sent all the same. A fan clip shows to nobody
 * before our AI looked at it, so for that one it is a try that failed.
 */
async function addLook(input: string, outDir: string, hasAudio: boolean, signal?: AbortSignal): Promise<void> {
  const look = join(outDir, "look");
  try {
    await mkdir(look);
    await run("ffmpeg", lookArgs({ input, outDir: look, hasAudio }), signal);
  } catch (problem) {
    if (signal) throw problem;
    console.error("A clip has no stills:", problem instanceof Error ? problem.message : String(problem));
    await rm(look, { recursive: true, force: true });
  }
}

/** Refuses a fan clip that isn't as long as one may be. */
function checkLength(ms: number): void {
  if (ms < FAN_CLIP.leastMs) throw new Refused("too_short");
  if (ms > FAN_CLIP.mostMs) throw new Refused("too_long");
}

async function encode(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const limit = Number(request.headers["x-limit-ms"]) || 0,
    signal = limit > 0 ? AbortSignal.timeout(limit) : undefined;
  const work = await mkdtemp(join(tmpdir(), "clip-"));
  try {
    const input = join(work, "original");
    const outDir = join(work, "mp4");
    await pipeline(request, createWriteStream(input), { signal });
    const facts = await describe(input, signal).catch((problem: unknown) => {
      throw signal ? new Refused("unreadable") : problem;
    });
    if (signal) checkLength(facts.durationMs);
    await mkdir(outDir);
    await run(
      "ffmpeg",
      ffmpegArgs({ input, outDir, ...facts, ...(signal && { cutSeconds: FAN_CLIP.cutSeconds }) }),
      signal,
    );
    if (signal) {
      facts.durationMs = (await describe(join(outDir, "240.mp4"), signal)).durationMs;
      checkLength(facts.durationMs);
    }
    if (request.headers["x-look"] === "1") await addLook(input, outDir, facts.hasAudio, signal);
    signal?.throwIfAborted();
    await writeFile(join(outDir, "facts.json"), JSON.stringify(facts));
    response.writeHead(200, { "content-type": "application/gzip" });
    const tar = spawn("tar", ["-cz", "-C", outDir, "."], {
      signal,
      killSignal: "SIGKILL",
      stdio: ["ignore", "pipe", "ignore"],
    });
    const closed = new Promise<number | null>(resolve => {
      tar.once("close", resolve);
      // Failed to spawn. Once a process exists, even an abort error must wait for close.
      tar.once("error", () => {
        if (tar.pid === undefined) resolve(null);
      });
    });
    tar.on("error", problem => tar.stdout.destroy(problem));
    try {
      await pipeline(tar.stdout, response, { signal });
      if ((await closed) !== 0) throw new Error("The clip archive failed");
    } finally {
      if (tar.exitCode === null && tar.signalCode === null) tar.kill("SIGKILL");
      await closed;
    }
  } catch (problem) {
    // Whatever failed once the time was over failed because it was stopped.
    const why = signal?.aborted ? "too_slow" : problem instanceof Refused ? problem.why : null;
    if (!response.headersSent)
      response.writeHead(422, { "content-type": "text/plain; charset=utf-8", ...(why && { "x-refused": why }) });
    response.end(why ?? (problem instanceof Error ? problem.message : String(problem)));
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

const server = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") response.end("ok");
  else if (request.method === "POST" && request.url === "/encode") void encode(request, response);
  else response.writeHead(404).end();
});
server.listen(PORT, () => process.send?.(server.address()));
