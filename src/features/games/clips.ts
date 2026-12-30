import { deleteRemoved, keepForUndo } from "./undo.ts";
import { waitsToGo } from "../../lib/files/removals.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { looksOn } from "../record/record.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { clipLength } from "./clip-length.ts";
import { fakeEncoder } from "./fake-encoder.ts";
import { GameError } from "./fields.ts";
import { clipsToEncode, failureOf, LADDER_TRIES, recordLadder } from "./ladders.ts";
import { CLIPS_MOST, isHeld, nextPosition, randomKey, storeUpload, uploadBytes } from "./media.ts";
import type { MakerGame } from "./ports.ts";
import { partOf } from "./questions.ts";
import { ladderRepository, mayTakeOut, mediaRepository } from "./repository.ts";

const words = inAsked(pickMakerWords);
const w = inAsked(language => pickMakerWords(language).media);
export const CLIP_MAX_BYTES = 30_000_000;
type Shape = "upright" | "wide";
type Root = Pick<AppRoot, "files" | "encoder" | "auth" | "runInBackground"> & Partial<Pick<AppRoot, "looker">>;

export function encoderOf(root: Root, repo = ladderRepository()) {
  if (!root.auth.production) return fakeEncoder(root.files, repo);
  if (!root.encoder) throw new GameError(words.questions.locked, 503);
  return root.encoder;
}

export async function recordClips(files: Root["files"], gameId?: string, repo = ladderRepository()) {
  for (const { key } of await repo.unrecorded(gameId)) await recordLadder(repo, files, key);
}

/** Which of these clips our AI is to look at, so the encoder keeps what it needs beside their sizes. None while the looks are off, or by someone under 18. */
async function toLookAt(
  { looker }: Root,
  keys: string[],
  repo: ReturnType<typeof ladderRepository>,
): Promise<Set<string>> {
  const looks = keys.length > 0 && !!looker && looker.name !== "off" && (await looksOn(looker)).looks;
  return new Set(looks ? await repo.byAdults(keys) : []);
}

export async function encodeClips(root: Root, clock: Clock = systemClock) {
  const repo = ladderRepository(clock);
  await recordClips(root.files, undefined, repo);
  const encoder = encoderOf(root, repo);
  // The notes are read after the list. So a clip that is taken out in between is in them, or its file is gone.
  const waiting = await clipsToEncode(root.files, clock.epochMs()),
    gone = await waitsToGo(root.files),
    keys = waiting.filter(key => !gone.has(key));
  const look = await toLookAt(root, keys, repo);
  for (const key of keys) await encoder.stream(key, look.has(key));
  return keys.length;
}

export function clipShape(shape: string): Shape {
  if (shape !== "upright" && shape !== "wide") throw new GameError(words.questions.missing, 404);
  return shape;
}

function clipInfo(contentType: string, bytes: Uint8Array) {
  const mime = contentType.split(";", 1)[0]!.trim().toLowerCase();
  const extension =
    mime === "video/mp4" ? "mp4" : mime === "video/quicktime" ? "mov" : mime === "video/webm" ? "webm" : null;
  if (!extension) throw new GameError(w.types);
  if (bytes.length > CLIP_MAX_BYTES) throw new GameError(w.largeVideo(bytes.length), 413);
  const offset = extension === "webm" ? 0 : 4;
  const magic = extension === "webm" ? 0x1a45dfa3 : 0x66747970;
  if (bytes.length < offset + 4 || new DataView(bytes.buffer, bytes.byteOffset).getUint32(offset) !== magic)
    throw new GameError(w.video);
  const facts = clipLength(bytes);
  if (!facts) throw new GameError(w.video);
  if (facts.durationMs < 15000 || facts.durationMs > 60000) throw new GameError(w.length(facts.durationMs));
  return { extension, contentType: mime };
}

export function clipFormat(contentType: string, bytes: Uint8Array) {
  return clipInfo(contentType, bytes).extension;
}

export function clipsOf(root: Root, owner: MakerGame, shape: Shape, clock: Clock = systemClock, random = randomKey) {
  const repo = mediaRepository();
  const files = root.files;
  return {
    async list() {
      await recordClips(files, owner.id, ladderRepository(clock));
      const rows = await repo.forGame(owner.id).clips(shape);
      const clips = [...rows.public, ...rows.held].sort((a, b) => a.position - b.position);
      return Promise.all(
        clips.map(async clip => ({
          ...clip,
          held: rows.held.includes(clip),
          state: clip.encodedAt
            ? "added"
            : ((await failureOf(files, clip.key))?.tries ?? 0) >= LADDER_TRIES
              ? "failed"
              : "encoding",
        })),
      );
    },
    async upload(request: Request, mode: "add" | "first" = "add") {
      const bytes = await uploadBytes(request, CLIP_MAX_BYTES, w.largeVideo);
      const { contentType, extension: ext } = clipInfo(request.headers.get("content-type") ?? "", bytes);
      const ladders = ladderRepository(clock),
        encoder = encoderOf(root, ladders);
      const key = `clips/${owner.publicId}/${shape}-${random()}.${ext}`;
      let replaced: string | undefined;
      const clip = await storeUpload(files, key, bytes, () =>
        repo.edit(owner, partOf(shape), clock, async (store, game) => {
          const rows = await store.clips(shape);
          const held = game.state === "live";
          const position = mode === "first" ? 0 : nextPosition(rows, CLIPS_MOST, w.clipsFull);
          if (mode === "first") {
            replaced = (held ? rows.held : rows.public).find(row => row.position === 0)?.key;
            if (replaced) await store.removeClip(held, replaced);
          }
          return store.addClip(held, { key, shape, contentType, bytes: bytes.length, position });
        }),
      );
      root.runInBackground(async () => encoder.stream(key, (await toLookAt(root, [key], ladders)).has(key)));
      if (replaced) await deleteRemoved(files, [replaced], clock);
      return clip;
    },
    async remove(key: string, undo = false) {
      const { game, item, held } = await repo.edit(owner, partOf(shape), clock, async (store, game) => {
        const rows = await store.clips(shape);
        const held = isHeld(rows, key);
        mayTakeOut(game, !held);
        const item = (held ? rows.held : rows.public).find(row => row.key === key)!;
        if (!held && (game.state === "live" || game.state === "waiting")) {
          if (game.clipCount <= 1 || (item.encodedAt && item.ladder.length > 0 && game.encodedClips <= 1))
            throw new GameError(w.keepClip);
        }
        await store.removeClip(held, key);
        return { game, item, held };
      });
      if (undo) return keepForUndo(root, game, item, held, clock);
      await deleteRemoved(files, [key], clock);
    },
  };
}
