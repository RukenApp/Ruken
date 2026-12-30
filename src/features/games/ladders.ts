import { FAN_CLIP, LOOK_SECONDS, REFUSALS, type Refusal } from "../../../cloudflare/encoder/ladder.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { tarEntries } from "../../lib/files/tar.ts";

export const BANNER_KEY = /^pages\/banners\/[0-9a-f]{16}\.(?:jpg|png|webp)$/;
export const PHOTO_KEY = /^photos\/[0-9a-f]{16}\.(?:jpg|png|webp)$/;
export const isClipKey = (key: string) =>
  /^clips\/[a-z2-7]{10}\/(?:upright|wide)-[0-9a-f]{16}\.(?:mp4|webm|mov)$/.test(key);
// Keep the public media route's isLadderKey and the staff game-file check maker-only.
export const isFanClipKey = (key: string) =>
  /^fan\/[a-z][a-z0-9]{23}\/[1-9]\d{0,8}\/original\.(?:mp4|webm|mov)$/.test(key);
const FAN_SIZE = /^(?:(?:240|360|480|720|1080)\.mp4|poster\.jpg)$/;
export const FAN_LIMIT_MS = 600_000;
export class NoContainer extends Error {}
class Refused extends Error {
  readonly why: Refusal;
  constructor(why: Refusal) {
    super(why);
    this.why = why;
  }
}

export type Encoder = (
  original: ReadableStream<Uint8Array>,
  look?: boolean,
) => Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;

/** A failed clip is tried again an hour after its last try, and given up on after three. */
export const LADDER_RETRY_MS = 60 * 60 * 1000;
export const LADDER_TRIES = 3;
/** How many clips one hourly run asks the encoder for, so a first run over every stored clip does not start hundreds. */
export const LADDERS_PER_RUN = 30;

const LADDER_KEY =
  /^clips\/[a-z2-7]{10}\/mp4\/(?:upright|wide)-[0-9a-f]{16}\/(?:(?:240|360|480|720|1080)\.mp4|poster\.jpg)$/;

/** `clips/<public id>/mp4/<shape>-<16 hex>/`: inside the game's clips folder, so taking a game off empties it too. */
export function ladderFolderOf(clipKey: string): string {
  const slash = clipKey.lastIndexOf("/");
  const name = clipKey.slice(slash + 1);
  return `${clipKey.slice(0, slash)}/mp4/${name.slice(0, name.lastIndexOf("."))}/`;
}

export const factsKeyOf = (clipKey: string): string => `${ladderFolderOf(clipKey)}facts.json`;
export const failedMarkOf = (clipKey: string): string => `${ladderFolderOf(clipKey)}failed`;
/** What our AI looks at. It goes with the rest of the folder, and no address opens it. */
export const lookFolderOf = (clipKey: string): string => `${ladderFolderOf(clipKey)}look/`;
const LOOK_FILE = /^look\/(?:\d{3}\.jpg|sound\.m4a)$/;

export function isLadderKey(key: string): boolean {
  return LADDER_KEY.test(key);
}

/** The clip that a size or a poster was made from. Its address doesn't say which type of file that was, so this is each it can be. */
export function clipsBehind(ladderKey: string): string[] {
  const [clips, game, , name] = ladderKey.split("/");
  return ["mp4", "webm", "mov"].map(type => `${clips}/${game}/${name}.${type}`);
}

/** Removes a clip's ladder: the facts mark first, so nothing is served while the pieces go. */
export async function deleteLadderOf(files: FileStore, clipKey: string): Promise<void> {
  await files.delete(factsKeyOf(clipKey));
  await files.deleteAll(ladderFolderOf(clipKey));
}

interface Failure {
  tries: number;
  at: number;
  /** Only a finished fan attempt has a reason. A third attempt may still be running. */
  why?: Refusal | "ours";
}

export async function failureOf(files: FileStore, clipKey: string): Promise<Failure | null> {
  const kept = await files.get(failedMarkOf(clipKey));
  if (kept === null) return null;
  try {
    const read = JSON.parse(await new Response(kept.body).text()) as Partial<Failure>;
    const why = read.why === "ours" ? "ours" : REFUSALS.find(reason => reason === read.why);
    return { tries: Number(read.tries) || 0, at: Number(read.at) || 0, ...(why && { why }) };
  } catch (problem) {
    if (isFanClipKey(clipKey)) throw problem;
    return { tries: 0, at: 0 };
  }
}

export interface LadderDeps {
  files: FileStore;
  encode: Encoder;
  now: () => number;
  /** Keeps what our AI looks at too, until its look is over. */
  look?: boolean;
  log?: (line: string) => void;
}

const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

/** A fan attempt is durable before starting the container. A new alarm finding three unfinished tries
 * knows the last alarm died. Only the alarm can make that decision, never the hourly reader. */
export async function makeFanLadder(deps: LadderDeps, key: string): Promise<"done" | "retry" | "busy"> {
  const { files } = deps;
  if (!isFanClipKey(key) || (await files.head(factsKeyOf(key))) || !(await files.head(key))) return "done";
  const mark = failedMarkOf(key),
    before = await failureOf(files, key);
  const tries = (before?.tries ?? 0) + 1;
  // Discard a partial tar after a crash, without losing the count.
  const clear = async () => {
    for (const name of await files.list(ladderFolderOf(key))) if (name !== mark) await files.delete(name);
  };
  if (before) await clear();
  if (before?.why) return "done";
  if (tries > LADDER_TRIES) {
    await files.put(mark, json({ ...before, why: "ours" }));
    return "done";
  }
  await files.put(mark, json({ tries, at: deps.now() }));
  try {
    await makeLadder({ ...deps, look: true }, key, tries);
    return "done";
  } catch (problem) {
    if (problem instanceof NoContainer) {
      if (before) await files.put(mark, json(before));
      else await files.delete(mark);
      return "busy";
    }
    // A failed acknowledgement of the last write must never tear down a complete clip.
    if (await files.head(factsKeyOf(key))) return "done";
    const why = problem instanceof Refused ? problem.why : tries === LADDER_TRIES ? "ours" : undefined;
    if (why) await files.put(mark, json({ tries, at: deps.now(), why }));
    await clear();
    if (!(await files.head(key))) {
      await files.delete(mark);
      return "done";
    }
    return why ? "done" : "retry";
  }
}

/** Stores what the encoder made of a clip, and answers its facts. With `fanTry` it is a fan's clip, which has limits of its own. */
async function storeSizes(
  { files, look }: LadderDeps,
  folder: string,
  made: Parameters<typeof tarEntries>[0],
  fanTry: number | null,
) {
  const fan = fanTry !== null,
    stored = new Set<string>();
  let facts: Uint8Array | undefined,
    stills = 0,
    sound = false;
  for await (const entry of tarEntries(made)) {
    const name = entry.path.replace(/^\.\//, "");
    if (entry.kind !== "file") continue;
    if (name === "facts.json") facts = await entry.bytes(4096);
    else if ((fan ? FAN_SIZE.test(name) : isLadderKey(folder + name)) && entry.size > 0) {
      await files.putStream(folder + name, entry.stream(), entry.size);
      stored.add(name);
    } else if (look && LOOK_FILE.test(name) && entry.size > 0) {
      await files.putStream(folder + name, entry.stream(), entry.size);
      if (name === "look/sound.m4a") sound = true;
      else stills++;
    }
  }
  if (!facts) throw new Error("Missing ladder facts.");
  const measured = parseFacts(facts),
    { sizes } = measured;
  if (fan) {
    if (measured.durationMs < FAN_CLIP.leastMs) throw new Refused("too_short");
    if (measured.durationMs > FAN_CLIP.mostMs) throw new Refused("too_long");
    if (!stills || (measured.hasAudio && !sound)) throw new Error("Incomplete ladder.");
    facts = json({ ...measured, tries: fanTry });
  }
  if (!stored.has("poster.jpg") || stored.size !== sizes.length + 1 || sizes.some(size => !stored.has(`${size}.mp4`)))
    throw new Error("Incomplete ladder.");
  return facts;
}

/**
 * Makes `clipKey`'s ladder. The clip is looked for before, after the pieces and after the facts mark: a clip removed
 * at any point leaves nothing behind and nothing served. A failure empties the folder and marks it, for the hourly job.
 */
export async function makeLadder(deps: LadderDeps, clipKey: string, fanTry = 0): Promise<"made" | "gone" | "failed"> {
  const { files } = deps;
  const fan = isFanClipKey(clipKey);
  if (!fan && !isClipKey(clipKey)) return "gone";
  if (fan && (await files.head(factsKeyOf(clipKey)))) return "made";
  const folder = ladderFolderOf(clipKey);
  try {
    const original = await files.get(clipKey);
    if (original === null) {
      await files.deleteAll(folder);
      return "gone";
    }
    await files.delete(factsKeyOf(clipKey));
    const facts = await storeSizes(deps, folder, await deps.encode(original.body, deps.look), fan ? fanTry : null);
    if (!fan) await files.delete(failedMarkOf(clipKey));
    if ((await files.head(clipKey)) === null) {
      await files.deleteAll(folder);
      return "gone";
    }
    await files.put(factsKeyOf(clipKey), facts);
    if (fan) {
      // Once published, the original can legitimately go away. A8 sweeps deleted and replaced rounds.
      await files.delete(failedMarkOf(clipKey));
      return "made";
    }
    if ((await files.head(clipKey)) === null) {
      await deleteLadderOf(files, clipKey);
      return "gone";
    }
    return "made";
  } catch (problem) {
    if (fan) throw problem;
    const before = await failureOf(files, clipKey);
    await files.deleteAll(folder);
    if ((await files.head(clipKey)) === null) return "gone";
    const failure: Failure = { tries: (before?.tries ?? 0) + 1, at: deps.now() };
    await files.put(failedMarkOf(clipKey), new TextEncoder().encode(JSON.stringify(failure)));
    if ((await files.head(clipKey)) === null) {
      await files.deleteAll(folder);
      return "gone";
    }
    (deps.log ?? console.error)(
      `${clipKey} could not be encoded (try ${String(failure.tries)} of ${String(LADDER_TRIES)}): ${
        problem instanceof Error ? problem.message : String(problem)
      }`,
    );
    return "failed";
  }
}

/**
 * The stored clips the hourly job asks the encoder for: every clip with no facts mark, unless it failed under an hour
 * ago or has failed three times. That one rule covers a job that died, a failure, and the clips stored before ladders.
 */
export async function clipsToEncode(
  files: FileStore,
  now: number,
  limit = LADDERS_PER_RUN,
  removed?: ReadonlySet<string>,
): Promise<string[]> {
  const keys = await files.list("clips/");
  const stored = new Set(keys);
  const picked: string[] = [];
  for (const key of keys) {
    if (picked.length >= limit) break;
    if (!isClipKey(key) || removed?.has(key) || stored.has(factsKeyOf(key))) continue;
    if (stored.has(failedMarkOf(key))) {
      const failure = await failureOf(files, key);
      if (failure !== null && (failure.tries >= LADDER_TRIES || now - failure.at < LADDER_RETRY_MS)) continue;
    }
    picked.push(key);
  }
  return picked;
}

/**
 * The encoder as the site and the Durable Object reach it: the encoder's server (cloudflare/encoder/server.ts) at
 * `/encode`, through anything that can `fetch` it (the Container's port, or the journeys' stand-in on this machine).
 */
export function encoderOver(target: { fetch: typeof fetch }, base = "http://encoder", fan?: AbortSignal): Encoder {
  return async (original, look) => {
    const answer = await target.fetch(`${base}/encode`, {
      method: "POST",
      // An encoder that doesn't know it yet sends the sizes alone.
      headers: { ...(look && { "x-look": "1" }), ...(fan && { "x-limit-ms": String(FAN_LIMIT_MS) }) },
      ...(fan && { signal: fan }),
      body: original,
      // A stream sent as a body has to say it goes one way at a time.
      ...({ duplex: "half" } as object),
    });
    if (fan && !answer.ok) {
      const refused = REFUSALS.find(why => why === answer.headers.get("x-refused"));
      void answer.body?.cancel().catch(() => {});
      if (refused) throw new Refused(refused);
      throw new Error("Fan encoder failed");
    }
    if (!answer.ok || answer.body === null)
      throw new Error(`The encoder answered ${String(answer.status)}: ${(await answer.text()).slice(0, 300)}`);
    return answer.body;
  };
}

interface LadderFacts {
  width: number;
  height: number;
  durationMs: number;
  hasAudio: boolean;
  sizes: number[];
  tries?: number;
}

export async function fanFacts(files: FileStore, key: string) {
  const bytes = await bytesOf(files, factsKeyOf(key));
  return bytes && parseFacts(bytes);
}

export const ladderSizes = (width: number, height: number) =>
  [240, 360, 480, 720, 1080].filter(size => size === 240 || size <= Math.min(width, height));

function parseFacts(bytes: Uint8Array): LadderFacts {
  const raw: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (raw === null || typeof raw !== "object") throw new Error("Invalid ladder facts.");
  const facts = raw as LadderFacts;
  const { width, height, durationMs, hasAudio, sizes } = facts;
  const expected = ladderSizes(width, height);
  if (
    ![width, height, durationMs].every(n => Number.isSafeInteger(n) && n > 0) ||
    typeof hasAudio !== "boolean" ||
    !Array.isArray(sizes) ||
    sizes.length !== expected.length ||
    sizes.some((size, index) => size !== expected[index])
  )
    throw new Error("Invalid ladder facts.");
  return facts;
}

/** What our AI looks at in a clip: its stills in order, one for each second, and its sound, which a silent one has none of. */
export interface ClipLook {
  stills: { bytes: Uint8Array; contentType: string }[];
  sound: { bytes: Uint8Array; ms: number } | null;
}

async function bytesOf(files: FileStore, key: string): Promise<Uint8Array | null> {
  const kept = await files.get(key);
  return kept && new Uint8Array(await new Response(kept.body).arrayBuffer());
}

/** Null when not all of it is there, or the clip goes on after the last still, so a part of a clip is never taken for the whole. */
export async function clipLook(files: FileStore, clipKey: string): Promise<ClipLook | null> {
  const folder = lookFolderOf(clipKey),
    mark = await bytesOf(files, factsKeyOf(clipKey));
  const facts = mark && parseFacts(mark);
  if (!facts || facts.durationMs > LOOK_SECONDS * 1000) return null;
  const keys = (await files.list(folder)).filter(key => key.endsWith(".jpg")).sort();
  if (isFanClipKey(clipKey) && keys.some((key, i) => key !== folder + String(i + 1).padStart(3, "0") + ".jpg"))
    return null;
  const [sound, ...found] = await Promise.all([
    facts.hasAudio ? bytesOf(files, folder + "sound.m4a") : null,
    ...keys.map(key => bytesOf(files, key)),
  ]);
  const stills = found.flatMap(bytes => (bytes ? [{ bytes, contentType: "image/jpeg" }] : []));
  if (!stills.length || stills.length < keys.length || (facts.hasAudio && !sound)) return null;
  return { stills, sound: sound ? { bytes: sound, ms: facts.durationMs } : null };
}

/** Deletes it. The clip and its sizes stay. */
export async function dropClipLook(files: FileStore, clipKey: string): Promise<void> {
  await files.deleteAll(lookFolderOf(clipKey));
}

/** The clips that have it now. Its folder doesn't say which type of file each was, so all are called mp4 here: the folder and the id are the same. */
export async function clipsWithLook(files: FileStore): Promise<string[]> {
  const names = (await files.list("clips/")).flatMap(key => {
    const found = /^clips\/([a-z2-7]{10})\/mp4\/((?:upright|wide)-[0-9a-f]{16})\/look\//.exec(key);
    return found ? [`clips/${found[1]!}/${found[2]!}.mp4`] : [];
  });
  return [...new Set(names)];
}

export interface LadderRepository {
  /** Set encodedAt with the repository clock in the same update, matching only this original key. */
  updateGameClip(
    clipKey: string,
    data: { width: number; height: number; durationMs: number; ladder: number[] },
  ): Promise<void>;
}

export async function recordLadder(repo: LadderRepository, files: FileStore, clipKey: string): Promise<void> {
  if (!isClipKey(clipKey)) return;
  const mark = await files.get(factsKeyOf(clipKey));
  if (!mark) return;
  const { width, height, durationMs, sizes } = parseFacts(new Uint8Array(await new Response(mark.body).arrayBuffer()));
  await repo.updateGameClip(clipKey, { width, height, durationMs, ladder: sizes });
}
