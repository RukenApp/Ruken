import { systemClock, type Clock } from "../../lib/clock.ts";
import { servedTypeFor } from "../../lib/files/content-types.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { tarEntries } from "../../lib/files/tar.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, mergedAnswers, type Held, type MakerGame } from "../games/games.ts";
import {
  checkGameFiles,
  MAX_GAME_BYTES,
  MAX_GAME_FILES,
  MAX_UNREAL_FILE_BYTES,
  megabytes,
  refusal,
  safePath,
  type PulledFile,
} from "./files-check.ts";
import { lfsPointer } from "./github.ts";
import type { GameFile, GameFilesRepository, GitHub, Target } from "./ports.ts";
import { mustBeCalm, noRoomFor } from "./room.ts";
import { fileScanner } from "./scan.ts";

const w = inAsked(language => pickMakerWords(language).gameFiles),
  questions = inAsked(language => pickMakerWords(language).questions);
const BUFFER_LIMIT = 8_000_000;
type Archive = Awaited<ReturnType<GitHub["tarball"]>>;

/** What a whole repository may unpack into, as all of it is read to find one folder. */
const MAX_REPO_BYTES = 2_000_000_000;
class TooBig extends Error {}

async function* gameEntries(archive: Archive, repoFolder: string) {
  const folder = repoFolder ? repoFolder + "/" : "";
  let all = 0;
  for await (const entry of tarEntries(archive)) {
    all += entry.size;
    if (all > MAX_REPO_BYTES) throw new TooBig();
    if (entry.kind === "directory" || entry.kind === "other") continue;
    const slash = entry.path.indexOf("/");
    if (slash < 0) continue;
    const relative = entry.path.slice(slash + 1);
    if (relative.startsWith(folder)) yield { entry, raw: relative.slice(folder.length) };
  }
}

async function checkArchive(target: Target, archive: Archive) {
  const scan = fileScanner(target);
  const entries: PulledFile[] = [];
  const files: GameFile[] = [];
  let bodies: Uint8Array[] | null = [];
  let index: string | null = null;
  let total = 0;
  for await (const { entry, raw } of gameEntries(archive, target.repoFolder)) {
    const file: PulledFile = { path: raw, size: entry.size, kind: entry.kind === "link" ? "link" : "file" };
    entries.push(file);
    total += entry.size;
    if (total > BUFFER_LIMIT) bodies = null;
    if (entries.length > MAX_GAME_FILES || entry.size > MAX_UNREAL_FILE_BYTES || total > MAX_GAME_BYTES) {
      index ??= "";
      break;
    }
    const path = safePath(raw);
    if (!path || file.kind === "link") continue;
    const scanner = scan.start(path, entry.size);
    const indexSize = raw === "index.html" ? Math.min(entry.size, 2_000_000) : 0;
    const keep = bodies !== null || entry.size <= 200 ? entry.size : indexSize;
    const bytes = new Uint8Array(keep);
    if (keep || scanner) {
      const reader = entry.stream().getReader();
      let offset = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        scanner?.write(value);
        if (offset < keep) bytes.set(value.subarray(0, keep - offset), offset);
        offset += value.length;
      }
      scanner?.finish();
    }
    if (raw === "index.html") index = new TextDecoder().decode(bytes.subarray(0, indexSize));
    if (entry.size <= 200 && new TextDecoder().decode(bytes).startsWith(lfsPointer)) file.kind = "lfs";
    files.push({ path, bytes: entry.size, contentType: servedTypeFor(path).contentType });
    bodies?.push(bytes);
  }
  return { verdict: checkGameFiles(entries, index), files, bodies, scan: scan.result() };
}

async function uploadArchive(archive: Archive, folder: string, manifest: GameFile[], files: FileStore, prefix: string) {
  let count = 0;
  for await (const { entry, raw } of gameEntries(archive, folder)) {
    const file = manifest[count++];
    if (!file || entry.kind !== "file" || file.path !== safePath(raw) || file.bytes !== entry.size)
      throw new GameError(w.refused, 503, "files");
    await files.putStream(prefix + file.path, entry.stream(), entry.size);
  }
  if (count !== manifest.length) throw new GameError(w.refused, 503, "files");
}

interface PullDeps {
  github: GitHub;
  files: FileStore;
  repository: Pick<GameFilesRepository, "installation" | "withPull" | "mayCopy" | "gamesOf">;
  clock?: Clock;
}

type PullSource = Pick<MakerGame, Exclude<keyof Target, "send">> & Held;

export async function pullGame(
  { github, files, repository, clock = systemClock }: PullDeps,
  game: PullSource,
  send = false,
) {
  const current = { ...game, ...mergedAnswers(game) };
  const repo = current.repoFullName;
  if (!repo) throw new GameError(questions.noPull, 400, "files");
  const target: Target = { ...current, repoFullName: repo, send };
  const installation = await repository.installation(game.makerUserId, repo);
  if (!installation) throw new GameError(w.notVisible, 403, "files");
  // Before anything is fetched, so files that are refused count as well.
  await mustBeCalm(repository, game.makerUserId);
  const id = crypto.randomUUID();
  const prefix = `files/${game.publicId}/${id}/`;
  let writing = false;
  try {
    const { sha: commitSha, title } = await github.commitOf(repo, target.repoBranch, installation);
    const download = () => github.tarball(repo, commitSha, installation);
    const checked = await checkArchive(target, await download());
    const verdict = checked.verdict.ok
      ? ((await noRoomFor(files, repository, game.makerUserId, checked.verdict.totalBytes, game.publicId)) ??
        checked.verdict)
      : checked.verdict;
    if (!verdict.ok) {
      await repository.withPull(target, clock, store => store.refuse(verdict.kept));
      throw new GameError(verdict.problem, 400, "files");
    }
    writing = true;
    if (checked.bodies) {
      for (const [i, file] of checked.files.entries()) await files.put(prefix + file.path, checked.bodies[i]!);
    } else {
      await uploadArchive(await download(), target.repoFolder, checked.files, files, prefix);
    }
    const pull = { id, commitSha, title, fileCount: verdict.fileCount, totalBytes: verdict.totalBytes };
    await repository.withPull(target, clock, store => store.land(pull, checked.files, checked.scan));
    return pull;
  } catch (error) {
    if (error instanceof TooBig) {
      const { kept, problem } = refusal((w, language) =>
        w.total(megabytes(MAX_REPO_BYTES + 1, language), megabytes(MAX_REPO_BYTES, language)),
      );
      await repository.withPull(target, clock, store => store.refuse(kept));
      throw new GameError(problem, 400, "files");
    }
    if (writing) await files.deleteAll(prefix).catch(() => {});
    if (error instanceof GameError) throw error;
    throw new GameError(w.refused, 503, "files");
  }
}
