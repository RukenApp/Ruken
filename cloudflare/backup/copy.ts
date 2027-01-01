// The second copy of the games, clips and pictures in `ruken-games`. A copy of what is there now is under `files/`. What was
// deleted or replaced since moves to `was/<day>/`, which the bucket's own rule empties after 12 days (docs/superpowers/rollback.md).
//
// What was locked away because it could harm a child is evidence, and only one copy may be left. So nothing under `locked/` is
// copied, and a copy that was made before it was locked is deleted at once, never kept with what was deleted. The same goes for
// what was made from a clip: its sizes and its poster show the same thing.

export interface Stored {
  key: string;
  size: number;
  etag: string;
  uploaded: Date;
  customMetadata?: Record<string, string>;
  httpMetadata?: object;
}
interface Listed {
  objects: Stored[];
  truncated: boolean;
  cursor?: string;
}
/** The part of an R2 bucket the copy uses. */
export interface Bucket {
  list(options: { prefix?: string; cursor?: string; include?: string[] }): Promise<Listed>;
  get(key: string): Promise<(Stored & { body: unknown }) | null>;
  put(
    key: string,
    body: unknown,
    options?: { customMetadata?: Record<string, string>; httpMetadata?: object },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
}

export const LOCKED = "locked/";
const NOW = "files/",
  WAS = "was/",
  /** When a run last left nothing to do. */
  DONE = "files-done";
/** One run may ask 10,000 things of Cloudflare, and a copy takes up to four. What is left goes with the next run. */
export const MOST_A_RUN = 2_000;
/** Cloudflare stops a timed run after 15 minutes. One that stops by itself before that can say what is left. */
export const RUN_MS = 12 * 60_000;
/** Files on their way at once. One after another, a run managed about 600. A Worker may have six connections open. */
const AT_ONCE = 5;

async function all(bucket: Bucket, prefix?: string): Promise<Map<string, Stored>> {
  const found = new Map<string, Stored>();
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor, include: ["customMetadata"] });
    for (const object of page.objects) found.set(object.key, object);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return found;
}

/** What a file is, wherever it lies. A copy keeps its first etag, since a file sent in parts gets another one when it is written whole. */
const sameAs = ({ size, etag, customMetadata }: Stored) => `${size} ${customMetadata?.["copy-of"] ?? etag}`;

/** Locking writes a file anew, and so did the copy: whole, both have the same etag, however the first one was sent. */
const written = ({ size, etag }: Stored) => `${size} ${etag}`;

/**
 * What a file and everything made from it have in common: `clips/<id>/wide-1.mp4` and the folder `clips/<id>/mp4/wide-1/`
 * (`ladderFolderOf` in src/features/games/ladders.ts).
 */
const roots = (key: string) => {
  // A game's own files can have any name, so only the very same one counts there.
  if (!/^(?:clips|fan)\//.test(key)) return key;
  const made = /^(.+)\/mp4\/([^/]+)\//.exec(key);
  return made ? `${made[1]}/${made[2]}` : key.replace(/\.[^./]*$/, "");
};
/** The key a copy was made from. */
const keyOf = (copy: string) => copy.replace(/^(?:files|was\/[^/]+)\//, "");
/** The stills our AI is sent of a clip. They can be made again, so they aren't copied. */
const STILLS = /^(?:clips|fan)\/.+\/mp4\/[^/]+\/look\//;

/** More files than this never go all at once. A list without any of them means that something is wrong with it. */
const FEW = 100;

export interface Copied {
  copied: number;
  moved: number;
  /** Copies of what is locked now. */
  removed: number;
  /** Not reached in this run. */
  left: number;
}

/** `hasTime` says whether the run may begin another file. */
export async function copyFiles(
  from: Bucket,
  to: Bucket,
  now: Date,
  most = MOST_A_RUN,
  hasTime = () => true,
): Promise<Copied> {
  const [source, copies, was] = await Promise.all([all(from), all(to, NOW), all(to, WAS)]);
  const locked = new Set([...source.values()].filter(({ key }) => key.startsWith(LOCKED)).map(written));
  const did: Copied = { copied: 0, moved: 0, removed: 0, left: 0 };

  // First, and all of it, whatever else there is to do.
  const isLocked = (file: Stored) => locked.has(sameAs(file)) || locked.has(written(file));
  const every = [...copies.values(), ...was.values()];
  const harm = new Set([
    ...every.filter(isLocked).map(({ key }) => roots(keyOf(key))),
    ...[...source.values()].filter(file => !file.key.startsWith(LOCKED) && isLocked(file)).map(({ key }) => roots(key)),
    // What was locked can be only stills, and says which file they are of.
    ...[...source.values()].flatMap(({ key, customMetadata }) =>
      key.startsWith(LOCKED) && customMetadata?.of ? [roots(customMetadata.of)] : [],
    ),
  ]);
  const harmful = every.filter(({ key }) => harm.has(roots(keyOf(key))));
  for (let at = 0; at < harmful.length; at += 1_000)
    await to.delete(harmful.slice(at, at + 1_000).map(({ key }) => key));
  for (const { key } of harmful) copies.delete(key);
  did.removed = harmful.length;

  if (copies.size > FEW && ![...copies.keys()].some(key => source.has(keyOf(key))))
    throw new Error("Every file is gone. Nothing was set aside.");

  const work: (() => Promise<void>)[] = [];
  const day = now.toISOString().slice(0, 10);
  /** Keeps the copy of what is gone or was replaced for a while. */
  const keep = async (copy: Stored) => {
    const object = await to.get(copy.key);
    if (object)
      await to.put(`${WAS}${day}/${copy.key.slice(NOW.length)}`, object.body, {
        customMetadata: object.customMetadata,
        httpMetadata: object.httpMetadata,
      });
    did.moved++;
  };

  for (const [key, file] of source) {
    if (key.startsWith(LOCKED) || STILLS.test(key) || harm.has(roots(key))) continue;
    const copy = copies.get(NOW + key);
    copies.delete(NOW + key);
    if (copy && sameAs(copy) === sameAs(file)) continue;
    work.push(async () => {
      if (copy) await keep(copy);
      const object = await from.get(key);
      // It went, or was locked, since the list was read. The next run sees that.
      if (!object || object.etag !== file.etag) return;
      await to.put(NOW + key, object.body, {
        customMetadata: { ...object.customMetadata, "copy-of": object.etag },
        httpMetadata: object.httpMetadata,
      });
      did.copied++;
    });
  }
  // What is left in `copies` isn't in the games' bucket any more.
  for (const copy of copies.values())
    work.push(async () => {
      await keep(copy);
      await to.delete(copy.key);
    });

  did.left = Math.max(0, work.length - most);
  const todo = work.slice(0, most).values();
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (const one of todo) {
        // One that can't be done doesn't stop the others. While one is left, no run counts as done, and the owner is told.
        if (!hasTime()) did.left++;
        else await one().catch(() => did.left++);
      }
    }),
  );
  if (!did.left) await to.put(DONE, now.toISOString());
  return did;
}

/** When each copy was last made whole, for the hourly report to notice one that is late. */
export async function newestCopies(to: Bucket) {
  const [dumps, done] = await Promise.all([all(to, "db/"), all(to, DONE)]);
  const newest = (objects: Map<string, Stored>) =>
    Math.max(0, ...[...objects.values()].map(({ uploaded }) => uploaded.getTime())) || null;
  return { database: newest(dumps), files: newest(done) };
}
