// node scripts/reencode-clips.ts plan|encode --write|verify|clean-hls --delete
// DIRECT_DATABASE_URL and --folder=... locally. For R2 use --bucket=..., CLOUDFLARE_ACCOUNT_ID
// and CLOUDFLARE_API_TOKEN. Outside the Preview job pin PREVIEW_DATABASE_HOST and pass --preview.
// Default plan: $TMPDIR/ruken-reencode-plan.json. Show the private plan first. Obtain separate --production --owner-approved=... for each mutation.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { versionsFor } from "../cloudflare/encoder/ladder.ts";
import {
  encoderOver,
  factsKeyOf,
  isClipKey,
  ladderFolderOf,
  makeLadder,
  recordLadder,
  type Encoder,
  type LadderRepository,
} from "../src/features/games/ladders.ts";
import { checkFolderPrefix, type FileStore } from "../src/lib/files/store.ts";
import { slashed } from "./paths.ts";
import { checkTarget, PREVIEW_BUCKET, TEST_EMAIL_DOMAIN } from "./seed-preview.ts";

type Env = Record<string, string | undefined>;
type Clip = {
  key: string;
  table: "GameClip" | "GameHeldClip";
  encodedAt?: Date | null;
  ladder?: number[];
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
};
interface Session extends LadderRepository {
  clips(): Promise<Clip[]>;
  realAccounts(): Promise<number>;
  close(): Promise<void>;
}

function requireSafe(ok: unknown): asserts ok {
  if (!ok) throw new Error("Refused or incomplete clip job.");
}

function options(args: string[], env: Env) {
  const flag = { type: "boolean" } as const;
  const value = { type: "string" } as const;
  const { positionals, values: v } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      write: flag,
      delete: flag,
      production: flag,
      preview: flag,
      "owner-approved": value,
      "plan-file": value,
      "media-base": value,
      folder: value,
      bucket: value,
    },
  });
  const [step] = positionals;
  requireSafe(positionals.length === 1 && step && ["plan", "encode", "verify", "clean-hls"].includes(step));
  requireSafe(Boolean(v.write) === (step === "encode") && Boolean(v.delete) === (step === "clean-hls"));
  requireSafe(v.bucket === undefined || (v.bucket && (!env.R2_BUCKET || env.R2_BUCKET === v.bucket)));
  const bucket = v.bucket ?? env.R2_BUCKET;
  const approval = v["owner-approved"];
  if (v.production) {
    requireSafe(
      !v.preview &&
        env.GITHUB_ACTIONS !== "true" &&
        bucket === "ruken-games" &&
        approval &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(approval) &&
        new Date(approval).toISOString() === approval.replace("Z", ".000Z"),
    );
  } else requireSafe(!approval && (!bucket || bucket === PREVIEW_BUCKET));

  const target = checkTarget(env);
  const database = env.DIRECT_DATABASE_URL ?? env.DATABASE_URL;
  requireSafe(database && (!env.DATABASE_URL || database === env.DATABASE_URL));
  const address = new URL(database);
  requireSafe(
    ["postgres:", "postgresql:"].includes(address.protocol) &&
      [...address.searchParams.keys()].every(k => ["sslmode", "channel_binding", "schema"].includes(k)),
  );
  if (target.ok && target.local) {
    requireSafe(v.folder && !bucket && !v.production && !v.preview);
  } else {
    requireSafe(
      !v.folder &&
        address.hostname.endsWith(".neon.tech") &&
        env.CLOUDFLARE_API_TOKEN &&
        /^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID ?? ""),
    );
    if (v.production) {
      requireSafe(address.hostname.toLowerCase() !== env.PREVIEW_DATABASE_HOST?.trim().toLowerCase());
    } else {
      const manual = v.preview && env.GITHUB_ACTIONS !== "true" && env.PREVIEW_DATABASE_HOST === address.hostname;
      requireSafe(bucket === PREVIEW_BUCKET && (manual || checkTarget(env).ok));
    }
  }
  const media = v["media-base"];
  if (media !== undefined) {
    const url = new URL(media);
    requireSafe(
      !url.username &&
        !url.password &&
        (url.protocol === "https:" ||
          (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))),
    );
  }
  return {
    step,
    url: database,
    production: v.production,
    folder: v.folder,
    bucket,
    media,
    plan: resolve(v["plan-file"] ?? join(tmpdir(), "ruken-reencode-plan.json")),
  };
}

async function connect(url: string): Promise<Session> {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("../tests/support/generated/prisma/client.ts");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  return {
    realAccounts: () => db.user.count({ where: { NOT: { email: { endsWith: "@" + TEST_EMAIL_DOMAIN } } } }),
    async clips() {
      const select = { key: true, encodedAt: true, ladder: true, width: true, height: true, durationMs: true } as const;
      return [
        ...(await db.gameClip.findMany({ select })).map(row => ({ ...row, table: "GameClip" as const })),
        ...(await db.gameHeldClip.findMany({ select: { key: true } })).map(row => ({
          ...row,
          table: "GameHeldClip" as const,
        })),
      ];
    },
    async updateGameClip(key, data) {
      await db.gameClip.update({ where: { key }, data: { ...data, encodedAt: new Date() } });
    },
    close: () => db.$disconnect(),
  };
}

function safeKey(key: string) {
  requireSafe(
    key.startsWith("clips/") && key.split("/").every(part => /^[\w.-]+$/.test(part) && part !== "." && part !== ".."),
  );
  return key;
}

function complete(store: Pick<FileStore, "head" | "get" | "put" | "delete" | "list">): FileStore {
  return {
    ...store,
    async putStream(key, body, size) {
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      requireSafe(bytes.length === size);
      await store.put(key, bytes);
    },
    async hasAny(prefix) {
      return (await store.list(prefix)).length > 0;
    },
    async deleteAll(prefix) {
      checkFolderPrefix(prefix);
      const keys = await store.list(prefix);
      for (const key of keys) {
        requireSafe(key.startsWith(prefix));
        await store.delete(key);
      }
      return keys.length;
    },
    // Re-encoding never asks how much room files take.
    folders: () => Promise.reject(new Error("Not here")),
    measure: () => Promise.reject(new Error("Not here")),
  };
}

function missing(error: unknown) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  return null;
}

export function folderStore(root: string): FileStore {
  const path = (key: string) => join(root, safeKey(key));
  return complete({
    async head(key) {
      const info = await stat(path(key)).catch(missing);
      return info && { size: info.size, etag: '"' + info.mtimeMs + "-" + info.size + '"' };
    },
    async get(key, range) {
      const file = await this.head(key);
      if (!file) return null;
      const data = await readFile(path(key));
      return {
        file,
        body: new Response(range ? data.subarray(range.offset, range.offset + range.length) : data).body!,
      };
    },
    async put(key, bytes) {
      await mkdir(dirname(path(key)), { recursive: true });
      await writeFile(path(key), bytes);
    },
    async delete(key) {
      await rm(path(key), { force: true });
    },
    async list(prefix) {
      checkFolderPrefix(prefix);
      const dir = prefix === "clips/" ? join(root, "clips") : path(prefix.slice(0, -1));
      const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(missing);
      return (entries ?? [])
        .filter(e => e.isFile())
        .map(e => prefix + slashed(join(e.parentPath, e.name).slice(dir.length + 1)));
    },
  });
}

export function r2Store(bucket: string, env: Env, http: typeof fetch = fetch): FileStore {
  const base = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/r2/buckets/${bucket}/objects`;
  async function request(path: string, init: RequestInit = {}) {
    const res = await http(base + path, {
      ...init,
      redirect: "error",
      headers: { Authorization: "Bearer " + env.CLOUDFLARE_API_TOKEN, ...init.headers },
    });
    requireSafe(res.ok);
    return res;
  }
  async function objects(prefix: string) {
    const result: { key: string; size: number; etag: string }[] = [];
    const query = new URLSearchParams({ prefix, per_page: "1000" });
    const seen = new Set<string>();
    for (;;) {
      const page = (await (await request("?" + query)).json()) as {
        success: boolean;
        result: typeof result;
        result_info?: { is_truncated?: boolean; cursor?: string };
      };
      requireSafe(page && typeof page === "object" && page.success === true && Array.isArray(page.result));
      for (const entry of page.result) {
        requireSafe(
          entry &&
            typeof entry === "object" &&
            typeof entry.key === "string" &&
            Number.isSafeInteger(entry.size) &&
            entry.size >= 0 &&
            typeof entry.etag === "string",
        );
        result.push(entry);
      }
      const truncated = page.result_info?.is_truncated;
      requireSafe(truncated === undefined || typeof truncated === "boolean");
      if (!truncated) return result;
      const cursor = page.result_info?.cursor;
      requireSafe(typeof cursor === "string" && cursor.trim() && !seen.has(cursor));
      seen.add(cursor);
      query.set("cursor", cursor);
    }
  }
  return complete({
    async list(prefix) {
      checkFolderPrefix(prefix);
      return (await objects(prefix)).map(o => o.key);
    },
    async head(key) {
      return (await objects(key)).find(o => o.key === key) ?? null;
    },
    async get(key, range) {
      const file = await this.head(key);
      if (!file) return null;
      const res = await request(
        "/" + safeKey(key),
        range
          ? {
              headers: { Range: `bytes=${range.offset}-${range.offset + range.length - 1}` },
            }
          : {},
      );
      requireSafe(res.body);
      return { file, body: res.body };
    },
    async put(key, bytes) {
      await request("/" + safeKey(key), { method: "PUT", body: new Uint8Array(bytes) });
    },
    async delete(key) {
      const res = await http(base + "/" + safeKey(key), {
        method: "DELETE",
        redirect: "error",
        headers: { Authorization: "Bearer " + env.CLOUDFLARE_API_TOKEN },
      });
      requireSafe(res.ok || res.status === 404);
    },
  });
}

const ENCODER_DIR = join(dirname(fileURLToPath(import.meta.url)), "../cloudflare/encoder");
let encoderImage: string | undefined;
let localFfprobe: boolean | undefined;

function buildEncoderImage(): string {
  if (!encoderImage) {
    const built = execFileSync("docker", ["build", "-q", ENCODER_DIR], {
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
    requireSafe(built);
    encoderImage = built;
  }
  return encoderImage;
}

export function dockerEncoder() {
  let container: string | undefined;
  let encode: Encoder | undefined;
  const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8", stdio: "pipe" }).trim();
  return {
    async start() {
      if (!encode) {
        const image = buildEncoderImage();
        container = docker("run", "-d", "--rm", "--platform", "linux/amd64", "-p", "127.0.0.1::8080", image);
        const hostPort = docker("port", container, "8080/tcp").split(/\r?\n/)[0]?.trim();
        requireSafe(hostPort);
        const base = "http://" + hostPort;
        for (let i = 0; i < 100; i++) {
          if (
            await fetch(base + "/health").then(
              r => r.ok,
              () => false,
            )
          ) {
            encode = encoderOver({ fetch }, base);
            break;
          }
          await delay(100);
        }
        requireSafe(encode);
      }
      return encode;
    },
    close() {
      if (container) {
        const id = container;
        container = undefined;
        docker("rm", "-f", id);
      }
    },
  };
}

function ffprobeJson(bytes: Buffer) {
  const args = [
    "-v",
    "error",
    "-show_entries",
    "stream=codec_type,start_pts,start_time,sample_rate:format=start_time",
    "-of",
    "json",
  ];
  // ffprobe can exit after reading fast-start metadata, breaking a large stdin write.
  const dir = mkdtempSync(join(tmpdir(), "ruken-probe-"));
  try {
    const file = join(dir, "clip.mp4");
    writeFileSync(file, bytes, { mode: 0o600 });
    localFfprobe ??= spawnSync("ffprobe", ["-version"], { stdio: "ignore" }).status === 0;
    if (localFfprobe) {
      return JSON.parse(execFileSync("ffprobe", [...args, file], { encoding: "utf8", stdio: "pipe" }));
    }
    const image = buildEncoderImage();
    return JSON.parse(
      execFileSync(
        "docker",
        [
          "run",
          "--rm",
          // The image's own user can't open a file that only this one may read.
          ...(process.getuid ? ["--user", `${process.getuid()}:${process.getgid!()}`] : []),
          "--mount",
          `type=bind,"source=${realpathSync(dir).replaceAll('"', '""')}",target=/probe,readonly`,
          "--platform",
          "linux/amd64",
          image,
          "ffprobe",
          ...args,
          "/probe/clip.mp4",
        ],
        { encoding: "utf8", stdio: "pipe" },
      ),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function checkStarts(result: {
  streams: { codec_type: string; start_pts: number; start_time: string; sample_rate?: string }[];
  format: { start_time: string };
}) {
  const finite = (value: string) => typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value));
  const video = result.streams.find(s => s.codec_type === "video");
  requireSafe(
    finite(result.format.start_time) &&
      Number(result.format.start_time) === 0 &&
      video &&
      video.start_pts === 0 &&
      finite(video.start_time) &&
      Number(video.start_time) === 0,
  );
  for (const stream of result.streams) {
    if (stream.codec_type !== "audio") continue;
    const rate = Number(stream.sample_rate);
    requireSafe(
      finite(stream.start_time) &&
        Number.isFinite(rate) &&
        rate > 0 &&
        Math.abs(Number(stream.start_time)) <= 1024 / rate,
    );
  }
}

function probe(bytes: Buffer) {
  let fast = false;
  for (let at = 0; at + 8 <= bytes.length;) {
    const size = bytes.readUInt32BE(at);
    requireSafe(size >= 8 && at + size <= bytes.length);
    const box = bytes.toString("ascii", at + 4, at + 8);
    if (box === "moov") fast = true;
    if (box === "mdat") {
      requireSafe(fast);
      checkStarts(ffprobeJson(bytes));
      return;
    }
    at += size;
  }
  throw new Error("Missing media data.");
}

async function verify(files: FileStore, clip: Clip, media: string | undefined, http: typeof fetch) {
  const { key } = clip;
  const mark = await files.get(factsKeyOf(key));
  requireSafe(mark && mark.file.size <= 4096);
  const { width, height, durationMs, hasAudio, sizes } = (await new Response(mark.body).json()) as {
    width: number;
    height: number;
    durationMs: number;
    hasAudio: boolean;
    sizes: number[];
  };
  requireSafe(
    [width, height, durationMs].every(n => Number.isSafeInteger(n) && n > 0) &&
      typeof hasAudio === "boolean" &&
      Array.isArray(sizes) &&
      JSON.stringify(sizes) === JSON.stringify(versionsFor(width, height).map(v => v.short)),
  );
  if (clip.table === "GameClip") {
    requireSafe(
      clip.encodedAt != null &&
        clip.width === width &&
        clip.height === height &&
        clip.durationMs === durationMs &&
        JSON.stringify(clip.ladder) === JSON.stringify(sizes),
    );
  }
  // Facts list resolutions. Compare each body with its independently stored byte count.
  for (const name of [...sizes.map(size => size + ".mp4"), "poster.jpg"]) {
    const path = ladderFolderOf(key) + name;
    const item = await files.get(path);
    requireSafe(item);
    const bytes = Buffer.from(await new Response(item.body).arrayBuffer());
    requireSafe(bytes.length >= 2 && bytes.length === item.file.size);
    if (name === "240.mp4") probe(bytes);
    if (media) {
      const url = new URL("/media/" + path, media);
      const full = await http(url, { redirect: "error" });
      requireSafe(full.status === 200 && bytes.equals(Buffer.from(await full.arrayBuffer())));
      const part = await http(url, { redirect: "error", headers: { Range: "bytes=0-1" } });
      requireSafe(
        part.status === 206 &&
          part.headers.get("content-range") === "bytes 0-1/" + bytes.length &&
          bytes.subarray(0, 2).equals(Buffer.from(await part.arrayBuffer())),
      );
    }
  }
}

interface Adapters {
  connect?: typeof connect;
  files?: FileStore;
  encode?: Encoder;
  http?: typeof fetch;
}

export async function run(args: string[], env: Env, adapters: Adapters = {}) {
  const opts = options(args, env);
  const parent = await realpath(dirname(opts.plan));
  if (opts.folder) {
    const root = await realpath(opts.folder);
    // From the bucket folder to the plan's folder: only a path that climbs out, or names another drive, is outside.
    const out = relative(root, parent);
    requireSafe(out === ".." || out.startsWith(".." + sep) || isAbsolute(out));
  }
  const db = await (adapters.connect ?? connect)(opts.url);
  const docker = dockerEncoder();
  try {
    if (!opts.production) requireSafe((await db.realAccounts()) === 0);
    const files =
      adapters.files ?? (opts.folder ? folderStore(opts.folder) : r2Store(opts.bucket!, env, adapters.http ?? fetch));
    const plan = [];
    const seen = new Set<string>();
    for (const clip of await db.clips()) {
      const { key } = clip;
      requireSafe(isClipKey(key));
      const prefix = ladderFolderOf(key).replace("/mp4/", "/hls/");
      requireSafe(!seen.has(prefix));
      seen.add(prefix);
      const hls = await files.list(prefix);
      for (const name of hls) requireSafe(safeKey(name).startsWith(prefix));
      plan.push({ ...clip, original: !!(await files.head(key)), made: !!(await files.head(factsKeyOf(key))), hls });
    }
    const summary = {
      step: opts.step,
      clips: plan.length,
      held: plan.filter(c => c.table === "GameHeldClip").length,
      missing: plan.filter(c => !c.original).length,
      existing: plan.filter(c => c.made).length,
      hls: plan.reduce((sum, c) => sum + c.hls.length, 0),
      encoded: 0,
      healed: 0,
      failed: 0,
      verified: 0,
      deleted: 0,
    };
    const temp = await mkdtemp(join(parent, ".reencode-"));
    try {
      await writeFile(join(temp, "plan"), JSON.stringify({ summary, clips: plan }, null, 2), { mode: 0o600 });
      await rename(join(temp, "plan"), opts.plan);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
    for (const clip of plan) {
      if (opts.step === "encode" && !clip.made && clip.original) {
        const result = await makeLadder(
          { files, encode: adapters.encode ?? (await docker.start()), now: Date.now, log: () => {} },
          clip.key,
        );
        if (result !== "made") {
          summary.failed++;
          continue;
        }
        if (clip.table === "GameClip") await recordLadder(db, files, clip.key);
        summary.encoded++;
      } else if (opts.step === "encode" && clip.made && clip.table === "GameClip" && !clip.encodedAt) {
        await recordLadder(db, files, clip.key);
        summary.healed++;
      }
      if (opts.step === "verify" || opts.step === "clean-hls") {
        try {
          await verify(files, clip, opts.media, adapters.http ?? fetch);
          summary.verified++;
        } catch {
          summary.failed++;
        }
      }
    }
    if (opts.step === "clean-hls" && summary.verified === plan.length) {
      for (const clip of plan) {
        for (const name of clip.hls) {
          await files.delete(name);
          summary.deleted++;
        }
      }
    }
    return summary;
  } finally {
    try {
      docker.close();
    } finally {
      await db.close();
    }
  }
}

if (fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const summary = await run(process.argv.slice(2), process.env);
    console.log(JSON.stringify(summary));
    if (summary.failed) process.exitCode = 1;
  } catch {
    console.error("Clip job refused or interrupted. Check the target, flags and local tools.");
    process.exitCode = 1;
  }
}
