import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { systemClock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { ladderFolderOf, lookFolderOf } from "../games/games.ts";
import { ADDRESS_MS, CLIP_BYTES } from "./limits.ts";
import type { SignedPost } from "./ports.ts";
import { isSample, isSampleSize } from "./samples.ts";
import { keepUpload, startUpload } from "./store/posts.ts";

// The files of fan clips: section 3.3 of the Slice 10a spec. Each upload has a folder of its own, `fan/<post>/<round>/`, with the file as it came
// and, below that, the sizes, the poster and what our AI looks at.

const ENDINGS = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" } as const;
/** As it stands in `FanClip.type` once a file is here. */
export type ClipType = keyof typeof ENDINGS;

const folderOf = (post: string, round: number) => `fan/${post}/${String(round)}/`;
/** Where a clip's file is as it came. No address opens it. */
export const originalOf = (post: string, round: number, type: ClipType) => `${folderOf(post, round)}original.${ENDINGS[type]}`;

/** A lock or a rebuild in progress. This lies outside the folder the encoder replaces. */
export const fanHoldOf = (key: string) => key.split("/").slice(0, 3).join("/") + "/held";

const POST = /^[a-z][a-z0-9]{23}$/, ROUND = /^[1-9]\d{0,8}$/, SHOWN = /^(?:(?:240|360|480|720|1080)\.mp4|poster\.jpg)$/;
/** Where a size or the poster of a clip is. Null for anything else, so nobody can ask for the original, the stills or the sound. */
export const clipFileKey = (post: string, round: string, file: string) =>
  POST.test(post) && ROUND.test(round) && SHOWN.test(file) ? ladderFolderOf(originalOf(post, Number(round), "video/mp4")) + file : null;

/** What a file is, by its first 12 bytes and never by its name. Null: no MP4, MOV or WebM. What is really in it the encoder finds out. */
function typeOf(start: Uint8Array): ClipType | null {
  if (start.length < 12) return null;
  const view = new DataView(start.buffer, start.byteOffset);
  if (view.getUint32(0) === 0x1a45dfa3) return "video/webm";
  // `ftyp`, and then who made it: `qt  ` is QuickTime.
  return view.getUint32(4) !== 0x66747970 ? null : view.getUint32(8) === 0x71742020 ? "video/quicktime" : "video/mp4";
}

/** Reads until this many bytes are here, or there are no more. */
async function startOf(reader: ReadableStreamDefaultReader<Uint8Array>, least: number) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < least) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  const start = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    start.set(chunk, at);
    at += chunk.length;
  }
  return start;
}

/** Whatever can't be deleted now, the hourly sweep finds: no row names it. */
const orSweep = (work: Promise<unknown>) => work.catch((cause: unknown) => { console.error("A fan clip's file is left for the sweep:", cause); });

/**
 * Deletes all there is of one clip. `sent`: it was sent once, so what our AI looks at stays for the sweep. A look can still run then, or have
 * said harm and wait for its lock, which failed and is tried again.
 */
export async function dropClip(files: FileStore, post: string, round: number, sent: boolean) {
  const folder = folderOf(post, round), stays = lookFolderOf(originalOf(post, round, "video/mp4"));
  if (!sent) await files.deleteAll(folder);
  else for (const key of await files.list(folder)) if (!key.startsWith(stays)) await files.delete(key);
}

/**
 * `missing`: no such post of theirs that takes a file, or that still took this one when it was whole, as another upload that starts ends the one
 * before it. `size`: over 95 MB, or not the size that was said. `type`: no MP4, MOV or WebM. `sample`: outside production only Ruken's own sample
 * clips are taken. `day`: five uploads of this post began today. `most`: twenty did in all, so it takes no more.
 */
export type FileAnswer = "taken" | "missing" | "size" | "type" | "sample" | "day" | "most";
/**
 * Takes a clip as it comes in, the first of a post or a new one, and never holds more of it than a piece. All that can be refused is refused
 * before a byte is stored or a number is given out. One that stops half way throws, and leaves the post as it was.
 */
export async function takeClipFile(root: Pick<AppRoot, "auth" | "files">, userId: string, postId: string, body: ReadableStream<Uint8Array>, bytes: number,
  clock = systemClock): Promise<FileAnswer> {
  const { files } = root, reader = body.getReader();
  const refuse = (why: FileAnswer) => {
    void reader.cancel().catch(() => {});
    return why;
  };
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > CLIP_BYTES) return refuse("size");
  const anything = root.auth.production;
  if (!anything && !isSampleSize(bytes)) return refuse("sample");
  // A sample is small, so all of it is read before any of it is stored.
  let start: Uint8Array | null = await startOf(reader, anything ? 12 : bytes + 1);
  if (start.length > bytes || !anything && start.length !== bytes) return refuse("size");
  if (!anything && !isSample({ bytes: start.length, sha256: createHash("sha256").update(start).digest("hex") })) return refuse("sample");
  const type = typeOf(start);
  if (!type) return refuse("type");
  const round = await startUpload(userId, postId, clock).catch(problem => {
    void reader.cancel().catch(() => {});
    throw problem;
  });
  if (typeof round === "string") return refuse(round);

  const key = originalOf(postId, round, type);
  let left = bytes, wrong = false;
  const passing = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = start ?? (await reader.read()).value;
      start = null;
      left -= next?.length ?? 0;
      wrong = left < 0 || !next && left > 0;
      if (wrong) controller.error(new Error("Not the size that was said"));
      else if (next) controller.enqueue(next);
      else controller.close();
    },
    cancel: reason => reader.cancel(reason),
  });
  try {
    await files.putStream(key, passing, bytes);
  } catch (cause) {
    void reader.cancel().catch(() => {});
    await orSweep(files.delete(key));
    if (wrong) return "size";
    throw cause;
  }
  // If this throws, nobody knows whether it was written. The file stays, as a post must never name one that is gone, and the sweep asks again.
  const kept = await keepUpload(userId, postId, { round, type, bytes }, new Date(clock.epochMs()));
  if (!kept) {
    await orSweep(files.delete(key));
    return "missing";
  }
  if (kept.before) await orSweep(dropClip(files, postId, kept.before, kept.sent));
  return "taken";
}

/** One signature for all files of a clip, for one reader and until one time. `cookie` is their session's, so nobody else's browser can use it. */
function signed({ auth: { secret } }: Pick<AppRoot, "auth">, post: string, round: string, until: string, cookie: string | null) {
  // With no secret anybody could sign.
  if (!secret.trim()) throw new Error("The Worker has no BETTER_AUTH_SECRET.");
  const reader = cookie ? createHash("sha256").update(cookie).digest("hex") : "";
  return createHmac("sha256", secret).update(`fan-clip:${post}:${round}:${until}:${reader}`).digest("base64url");
}

/** Where this person's browser gets one file of a clip that others see too: signed for five minutes and for them alone. `cookie` is null when they aren't signed in. */
export function fileAddress(root: Pick<AppRoot, "auth">, seen: SignedPost, file: string, cookie: string | null, clock = systemClock) {
  const until = String(clock.epochMs() + ADDRESS_MS), round = String(seen.round);
  return `/media/fan/${seen.post}/${round}/${file}?until=${until}&key=${signed(root, seen.post, round, until, cookie)}`;
}

/** Whether an address was made for this reader and is still good. It asks the database nothing. */
export function isGoodAddress(root: Pick<AppRoot, "auth">, address: URL, cookie: string | null, clock = systemClock) {
  if (!root.auth.secret.trim()) return false;
  const [, post, round] = /^\/media\/fan\/([^/]+)\/([^/]+)\/[^/]+$/.exec(address.pathname) ?? [], until = address.searchParams.get("until") ?? "";
  if (!post || !POST.test(post) || !round || !ROUND.test(round) || !/^\d{13}$/.test(until) || Number(until) <= clock.epochMs()) return false;
  const key = Buffer.from(address.searchParams.get("key") ?? ""), wanted = Buffer.from(signed(root, post, round, until, cookie));
  return key.length === wanted.length && timingSafeEqual(key, wanted);
}
