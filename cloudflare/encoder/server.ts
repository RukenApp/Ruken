// The encoder: a small web server in the Container, with ffmpeg beside it. Node runs it as it is (it strips the types). It is asked over the Container's port only
// (its Durable Object in cloudflare/worker.js), never from the internet. One request is one clip: the original's bytes
// in, a gzipped tar of its MP4s, poster and facts out (ladder.ts), and what our AI looks at when it is asked for. It keeps nothing between requests.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { ffmpegArgs, lookArgs, versionsFor } from "./ladder.ts";

const PORT = Number(process.env.PORT ?? 8080);

/** Runs a program and answers its standard output, or throws with the end of what it wrote to standard error. */
function run(program: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args);
    let out = "";
    let err = "";
    child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()));
    child.stderr.on("data", (chunk: Buffer) => (err += chunk.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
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
async function describe(input: string): Promise<{ width: number; height: number; hasAudio: boolean; durationMs: number; sizes: number[] }> {
  const probe = JSON.parse(
    await run("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,width,height:stream_side_data=rotation:format=duration",
      "-of",
      "json",
      input,
    ]),
  ) as Probe;
  const video = probe.streams.find((stream) => stream.codec_type === "video");
  if (video?.width === undefined || video.height === undefined) throw new Error("The file has no video.");
  const hasAudio = probe.streams.some((stream) => stream.codec_type === "audio");
  const rotation = video.side_data_list?.find(data => data.rotation !== undefined)?.rotation ?? 0;
  const [width, height] = Math.abs(rotation) % 180 === 90
    ? [video.height, video.width] : [video.width, video.height];
  const durationMs = Math.round(Number(probe.format.duration) * 1000);
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) throw new Error("Missing clip duration.");
  return { width, height, durationMs, hasAudio, sizes: versionsFor(width, height).map(v => v.short) };
}

/** The clip plays without them. So when they can't be made there are none, and the rest is sent all the same. */
async function addLook(input: string, outDir: string, hasAudio: boolean): Promise<void> {
  const look = join(outDir, "look");
  try {
    await mkdir(look);
    await run("ffmpeg", lookArgs({ input, outDir: look, hasAudio }));
  } catch (problem) {
    console.error("A clip has no stills:", problem instanceof Error ? problem.message : String(problem));
    await rm(look, { recursive: true, force: true });
  }
}

async function encode(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const work = await mkdtemp(join(tmpdir(), "clip-"));
  try {
    const input = join(work, "original");
    const outDir = join(work, "mp4");
    await pipeline(request, createWriteStream(input));
    const facts = await describe(input);
    await mkdir(outDir);
    await run("ffmpeg", ffmpegArgs({ input, outDir, ...facts }));
    if (request.headers["x-look"] === "1") await addLook(input, outDir, facts.hasAudio);
    await writeFile(join(outDir, "facts.json"), JSON.stringify(facts));
    response.writeHead(200, { "content-type": "application/gzip" });
    const tar = spawn("tar", ["-cz", "-C", outDir, "."]);
    await pipeline(tar.stdout, response);
  } catch (problem) {
    if (!response.headersSent) response.writeHead(422, { "content-type": "text/plain; charset=utf-8" });
    response.end(problem instanceof Error ? problem.message : String(problem));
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
