import { systemClock, type Clock } from "../../lib/clock.ts";
import { servedTypeFor } from "../../lib/files/content-types.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { zipEntries, ZipError, type ZipEntry } from "../../lib/files/zip.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickVersionWords } from "../../lib/words/versions/index.ts";
import { GameError, mergedAnswers, type Held, type MakerGame } from "../games/games.ts";
import { checkGameFiles, isMissingIndexHtml, MAX_FILE_BYTES, safePath } from "./files-check.ts";
import { lfsPointer } from "./github.ts";
import type { GameFile, GameFilesRepository, Pull, Target } from "./ports.ts";
import { mustBeCalm, noRoomFor } from "./room.ts";
import { fileScanner, flagsOf } from "./scan.ts";
import type { Upload } from "./uploads.ts";

const w = inAsked(language => pickMakerWords(language).gameFiles),
  zip = inAsked(language => pickVersionWords(language).zip);
const refused = (problem: string) => new GameError(problem, 400, "files");
/** Files are written a few at a time, and one up to this size is held in memory, so a write that fails for a moment is tried again. */
const TOGETHER = 4,
  BUFFER_LIMIT = 8_000_000;

interface Deps {
  files: FileStore;
  repository: Pick<GameFilesRepository, "withPull" | "files" | "scanned" | "rescan" | "mayCopy" | "gamesOf">;
  clock?: Clock;
}
type Game = Pick<MakerGame, Exclude<keyof Target, "send">> & Held;
const targetOf = (game: Game, send = false): Target => ({ ...game, ...mergedAnswers(game), send });

/** Runs the work on every row, a few at a time, and stops at the first that fails, once nothing is being written any more. */
async function each<T>(rows: readonly T[], work: (row: T) => Promise<void>) {
  const left = rows.values();
  let failed: { error: unknown } | undefined;
  await Promise.all(
    Array.from({ length: TOGETHER }, async () => {
      for (const row of left) {
        if (failed) return;
        try {
          await work(row);
        } catch (error) {
          failed ??= { error };
        }
      }
    }),
  );
  if (failed) throw failed.error;
}

/** Writes the files of a new copy, and takes them away again when the copy doesn't land. */
async function landing(files: FileStore, game: Game, work: (id: string, prefix: string) => Promise<Pull>) {
  const id = crypto.randomUUID(),
    prefix = `files/${game.publicId}/${id}/`;
  try {
    return await work(id, prefix);
  } catch (error) {
    await files.deleteAll(prefix).catch(() => {});
    if (error instanceof GameError) throw error;
    if (error instanceof ZipError) throw refused(zip[error.reason]);
    throw new GameError(w.refused, 503, "files");
  }
}

async function startOf(stream: ReadableStream<Uint8Array>, length: number) {
  const bytes = new Uint8Array(length),
    reader = stream.getReader();
  for (let at = 0; at < length;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes.set(value.subarray(0, length - at), at);
    at += value.length;
  }
  await reader.cancel();
  return bytes;
}

/** What a computer adds by itself is left out, and one folder that holds everything counts as the top. */
function gameEntries(all: ZipEntry[]) {
  const entries = all.filter(
    ({ path, kind }) => kind !== "directory" && !path.startsWith("__MACOSX/") && !/(?:^|\/)\.DS_Store$/.test(path),
  );
  const top = entries[0]?.path.split("/")[0] + "/";
  const wrapped = entries.every(({ path }) => path.startsWith(top));
  return entries.map(entry => ({ entry, path: wrapped ? entry.path.slice(top.length) : entry.path }));
}

/** The words our checks have for GitHub, told for a .zip. */
function zipWords(problem: string, entries: readonly { path: string; entry: ZipEntry }[]) {
  if (!entries.length || isMissingIndexHtml(problem)) return zip.noIndex;
  const link = entries.find(({ entry }) => entry.kind === "link");
  return link && problem === w.link(link.path) ? zip.link(link.path) : problem;
}

/** Unpacks a .zip that is here whole, checks it by the rules a copy from GitHub obeys, and makes it the game's newest files. */
export function landZip({ files, repository, clock = systemClock }: Deps, game: Game, upload: Upload) {
  const target = targetOf(game);
  return landing(files, game, async (id, prefix) => {
    await mustBeCalm(repository, game.makerUserId);
    const entries = gameEntries(await zipEntries(upload));
    const index = entries.find(({ path }) => path === "index.html")?.entry;
    // The sizes the .zip claims are checked here, and what comes out of it can't be more.
    const page =
      index && index.size <= MAX_FILE_BYTES ? await startOf(index.stream(), Math.min(index.size, 2_000_000)) : null;
    const verdict = checkGameFiles(
      entries.map(({ path, entry }) => ({ path, size: entry.size, kind: entry.kind === "link" ? "link" : "file" })),
      index ? new TextDecoder().decode(page ?? undefined) : null,
    );
    if (!verdict.ok) throw refused(zipWords(verdict.problem, entries));
    const full = await noRoomFor(files, repository, game.makerUserId, verdict.totalBytes, game.publicId);
    if (full) throw refused(full.problem);
    const scan = fileScanner(target);
    const manifest = entries.map(({ path, entry }): GameFile & { entry: ZipEntry } => {
      const safe = safePath(path)!;
      return { path: safe, bytes: entry.size, contentType: servedTypeFor(safe).contentType, entry };
    });
    await each(manifest, async ({ path, bytes, entry }) => {
      const reading = scan.start(path, bytes);
      if (bytes > BUFFER_LIMIT) {
        const read = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
          transform(piece, controller) {
            reading?.write(piece);
            controller.enqueue(piece);
          },
        });
        await files.putStream(prefix + path, entry.stream().pipeThrough(read), bytes);
      } else {
        const body = new Uint8Array(await new Response(entry.stream()).arrayBuffer());
        if (bytes <= 200 && new TextDecoder().decode(body).startsWith(lfsPointer)) throw refused(zip.lfs(path));
        reading?.write(body);
        await files.put(prefix + path, body);
      }
      reading?.finish();
    });
    const pull = {
      id,
      commitSha: null,
      title: upload.name,
      fileCount: verdict.fileCount,
      totalBytes: verdict.totalBytes,
    };
    await repository.withPull(target, clock, store =>
      store.land(
        pull,
        manifest.map(({ path, bytes, contentType }) => ({ path, bytes, contentType })),
        scan.result(),
        upload.name,
      ),
    );
    return pull;
  });
}

/**
 * Holds files from a .zip against what their maker says about the game now, as another copy from GitHub would. New websites need
 * the same files once more. Which ones a version may use is fixed when it is
 * made, so what a person checked is what runs. A game from GitHub is copied from there again instead. With `send` a copy that had to be
 * made is sent in the same step, so nobody changes the game in between. Says whether there was one.
 */
export async function copyFiles(
  { files, repository, clock = systemClock }: Deps,
  game: Game & Pick<MakerGame, "pendingPullId" | "livePullId" | "newestPullId">,
  send = false,
) {
  const target = targetOf(game, send),
    from = game.pendingPullId ?? game.livePullId ?? game.newestPullId;
  const was = from && (await repository.scanned(from));
  if (!was) throw refused(pickMakerWords(asked()).questions.noPull);
  const { connectHosts, scan, ...facts } = was;
  if (connectHosts.join() === target.connectHosts.join()) {
    await repository.rescan(from, flagsOf(scan, target));
    return false;
  }
  await mustBeCalm(repository, game.makerUserId);
  const full = await noRoomFor(files, repository, game.makerUserId, facts.totalBytes, game.publicId);
  if (full) throw refused(full.problem);
  const manifest = await repository.files(from);
  await landing(files, game, async (id, prefix) => {
    await each(manifest, async ({ path, bytes }) => {
      const file = await files.get(`files/${game.publicId}/${from}/${path}`);
      if (!file) throw new Error("A file of this version is gone");
      await files.putStream(prefix + path, file.body, bytes);
    });
    const pull = { ...facts, id };
    await repository.withPull(target, clock, store => store.land(pull, manifest, flagsOf(scan, target)));
    return pull;
  });
  return true;
}
