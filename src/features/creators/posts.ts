import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { dropClipLook, encoderOf, failedMarkOf, failureOf, fanFacts, LADDER_TRIES } from "../games/games.ts";
import { aiStops, looksOn } from "../record/record.ts";
import { fanHoldOf, originalOf } from "./files.ts";
import { gate, SINCE } from "./gates.ts";
import { CLIP_BYTES, FOLLOWED_BACK_MS, FOLLOWED_MOST, UNSENT_MS } from "./limits.ts";
import type { PostCard, SeenPost } from "./ports.ts";
import type { Asker, Person } from "./states.ts";
import { cardsOf } from "./store/cards.ts";
import { addDraft, addToDay, dropOwn, dropUnsent, saveClip, unsentSince, type LockPost } from "./store/posts.ts";
import { saveTaking, uploadsStopped } from "./store/settings.ts";
import { recordEncoding, releaseRebuilt, toMake } from "./store/encoding.ts";

// Posting a fan clip, and reading posts for a page. Unit A5, and B4 the reads.

/**
 * Why no clip can be posted now. `age`: they are under 18 and that isn't open. `game`: they can't post a clip of this one, which never says
 * why. `off`: it isn't taking any. `at_once`, `hour`, `day`, `kept`: their own limits. `busy`: Ruken's own. `break`: nobody could look at it.
 */
export type NoClip = "age" | "game" | "off" | "size" | "type" | "at_once" | "hour" | "day" | "kept" | "busy" | "break";
const TYPES = ["video/mp4", "video/quicktime", "video/webm"];

const mayYoung = (root: AppRoot, clock: Clock) => gate(root, "young", undefined, SINCE, clock);
/** Whether a clip that is sent now would be looked at: nobody sees one that wasn't. Clips may use the part of the month's money that words may not. */
export async function canBeLookedAt({ looker }: Pick<AppRoot, "looker">, now: Date): Promise<boolean> {
  if (looker.name === "off" || (await uploadsStopped())) return false;
  const { looks, rests } = await looksOn(looker);
  return looks && !rests && !(await aiStops(now)).stopOf("pictures");
}

/** Makes the draft, and counts it. `game` is the game's name in its address. */
export async function startClip(
  root: AppRoot,
  viewer: Pick<Viewer, "userId" | "ageBand">,
  { game, bytes, type }: { game: string; bytes: number; type: string },
  clock: Clock = systemClock,
): Promise<{ id: string } | { problem: NoClip }> {
  const now = new Date(clock.epochMs()),
    young = mayYoung(root, clock);
  if (viewer.ageBand !== "adult" && !young) return { problem: "age" };
  if (!(await canBeLookedAt(root, now))) return { problem: "break" };
  if (!TYPES.includes(type)) return { problem: "type" };
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > CLIP_BYTES) return { problem: "size" };
  return addDraft({ ...viewer, young }, { game, bytes, type }, now);
}
/**
 * Keeps the words, and with `send` sends the clip to be made and looked at. `changed`: it isn't in a state that can be sent, its file isn't
 * here yet, or it was sent already and no new one came. The words of a clip that can still change are kept whatever stops it. Whoever
 * calls it has read them: 1 to 100 letters, or none.
 */
export async function sendClip(
  root: AppRoot,
  viewer: Pick<Viewer, "userId" | "ageBand">,
  postId: string,
  wanted: { says: string | null; send: boolean },
  clock: Clock = systemClock,
): Promise<"kept" | "sent" | "missing" | "changed" | { problem: NoClip }> {
  const now = new Date(clock.epochMs()),
    poster = { ...viewer, young: mayYoung(root, clock) };
  const stopped = wanted.send && !(await canBeLookedAt(root, now));
  const saved = await saveClip(poster, postId, { ...wanted, send: wanted.send && !stopped }, now);
  if (saved === "kept" && stopped) return { problem: "break" };
  if (typeof saved === "string" || "problem" in saved) return saved;
  // This exact upload was sent. The hourly job picks it up if the request ends before the line hears.
  const key = originalOf(postId, saved.round, saved.type);
  root.runInBackground(async () => {
    try {
      await encoderOf(root).line(key);
    } catch {
      console.error("A sent fan clip was left for the hourly job");
    }
  });
  return "sent";
}

/** What didn't go says only which post it is of, as an error of the store or the database can hold more. The hourly job tries it again. */
const stayed = (what: "Files of a deleted clip" | "A clip that nobody sent", postId: string, error: unknown) => {
  console.error(`${what} stayed: ${postId}, ${error instanceof Error ? error.name : "unknown"}`);
};
/** All of a post's files, or all but what our AI looked at. The sweep takes that once no look and no lock of it is open. */
async function dropFiles(files: FileStore, postId: string, keepLook: boolean) {
  const folder = `fan/${postId}/`;
  if (!keepLook) await files.deleteAll(folder);
  else for (const key of await files.list(folder)) if (!key.includes("/look/")) await files.delete(key);
}
/**
 * Deletes a clip of theirs at once: the row first, then its files. A locked one is gone for them and stays for its case. False when there is no
 * such clip of theirs. It asks no gate, so it works also once that is shut again. One that somebody reported as possible harm to a child, with
 * no answer yet, is locked first by `lock`, in the same commit. Its creator hears the same true, and as soon: no answer waits for a file.
 */
export async function deletePost(
  { files, runInBackground }: Pick<AppRoot, "files" | "runInBackground">,
  userId: string,
  postId: string,
  lock: LockPost,
  clock: Clock = systemClock,
): Promise<boolean> {
  const goes = await dropOwn(userId, postId, lock, new Date(clock.epochMs()));
  if (typeof goes === "function") runInBackground(() => goes(files));
  else if (goes === "all" || goes === "but_look")
    runInBackground(() =>
      dropFiles(files, postId, goes === "but_look").catch((error: unknown) => {
        stayed("Files of a deleted clip", postId, error);
      }),
    );
  return goes !== null;
}
/** Lets go of what nobody sent within a day: drafts, and new clips in the place of another. The hourly job calls it (unit A8). One that fails stops no other. */
export async function clearUnsent(files: FileStore, clock: Clock = systemClock): Promise<void> {
  const before = new Date(clock.epochMs() - UNSENT_MS);
  for (const { id, userId } of await unsentSince(before)) {
    let folder: string | null = null;
    try {
      folder = await dropUnsent(userId, id, before);
    } catch (error) {
      stayed("A clip that nobody sent", id, error);
    }
    if (folder)
      await files.deleteAll(folder).catch((error: unknown) => {
        stayed("Files of a deleted clip", id, error);
      });
  }
}

/** The maker's switch for clips and streams of a game. False when it isn't their game. Unit B8 shows it. */
export const takePosts = (makerId: string, gameId: string, on: boolean, clock: Clock = systemClock): Promise<boolean> =>
  saveTaking(makerId, gameId, on, new Date(clock.epochMs()));

/**
 * Adds one to what happened with a post today: it played for 3 seconds, or Play was tapped on it. It never says who. Its creator's own and
 * staff's don't count.
 */
export async function countPost(seen: SeenPost, what: "watched" | "played", clock: Clock = systemClock): Promise<void> {
  if (seen.as === "anyone") await addToDay(seen.post, what, new Date(clock.epochMs()));
}

/** Record what finished and put the rest back on the line. Only the line knows if a third try is still running. */
export async function fanClipsToEncode(
  files: FileStore,
  clock: Clock = systemClock,
  only?: { post: string; round: number },
): Promise<string[]> {
  const keys: string[] = [];
  for (const clip of await toMake(only)) {
    const key = originalOf(clip.postId, clip.round, clip.type);
    try {
      const facts = await fanFacts(files, key);
      const failure = facts ? null : await failureOf(files, key);
      const tries = facts?.tries ?? failure?.tries ?? clip.tries;
      const now = new Date(clock.epochMs());
      if (facts) {
        if ((await recordEncoding(clip, tries, facts, now)) && clip.state !== "making") {
          // Back from a lock. Its owner already answered and no look needs the original.
          await releaseRebuilt(clip, async stillHeld => {
            await dropClipLook(files, key);
            await stillHeld();
            await files.delete(key);
            await stillHeld();
            await files.delete(fanHoldOf(key));
          });
        }
      } else if (failure?.why || (!failure && clip.state === "making" && clip.tries >= LADDER_TRIES)) {
        if (clip.state !== "making") {
          // This already passed a look. Keep the restored source and let the next sweep start a fresh attempt.
          captureException(new Error("A restored fan clip needs another encoding attempt"));
          await files.delete(failedMarkOf(key));
        } else if (await recordEncoding(clip, tries, failure?.why ?? "ours", now)) {
          await files.delete(key);
        }
      } else if (await files.head(key)) {
        if (tries > clip.tries && tries < LADDER_TRIES) await recordEncoding(clip, tries, null, now);
        keys.push(key);
      } else if (clip.state === "making") {
        await recordEncoding(clip, tries, "ours", now);
      }
    } catch {
      console.error("A fan clip could not be recorded");
    }
  }
  return keys;
}

type Doors = Parameters<typeof gate>[0];
/** Up for others now, and not from somebody they muted: what a list of other people's posts has. Its creator finds a hidden one in the Studio. */
const inLists = ({ seen }: PostCard) =>
  !seen.muted && !seen.hidden && (seen.state === "shown" || seen.state === "live");

/** One post, for its own address. Null when they can't see it, whatever the reason. */
export const postForAddress = async (
  root: Doors,
  asker: Asker,
  postId: string,
  clock: Clock = systemClock,
): Promise<PostCard | null> => (await cardsOf(root, asker, { posts: [postId] }, clock))[0] ?? null;
/**
 * What they can see of some games, without whom they muted: who is live, then the newest clips, `most` of either for each game. The feed picks
 * from it, and a game's page shows it.
 */
export async function postsOfGame(
  root: Doors,
  asker: Asker,
  gameIds: readonly string[],
  most: number,
  clock: Clock = systemClock,
): Promise<PostCard[]> {
  const cards = (await cardsOf(root, asker, { games: gameIds, most }, clock)).filter(inLists);
  return [...cards.filter(({ seen }) => seen.state === "live"), ...cards.filter(({ seen }) => seen.state !== "live")];
}
/** What these people show, the newest first, for Followed. More are read than it has, as some can be of a game that this person doesn't see. */
export const postsOfPeople = async (
  root: Doors,
  asker: Person,
  creatorIds: readonly string[],
  clock: Clock = systemClock,
): Promise<PostCard[]> =>
  (
    await cardsOf(
      root,
      asker,
      { people: creatorIds, since: new Date(clock.epochMs() - FOLLOWED_BACK_MS), most: FOLLOWED_MOST * 3 },
      clock,
    )
  )
    .filter(inLists)
    .slice(0, FOLLOWED_MOST);
/** What they can see of one creator, the newest first, and nothing when they muted them. Their own come with their states. */
export const postsOfPerson = async (
  root: Doors,
  asker: Asker,
  creatorId: string,
  clock: Clock = systemClock,
): Promise<PostCard[]> => (await cardsOf(root, asker, { person: creatorId }, clock)).filter(({ seen }) => !seen.muted);
