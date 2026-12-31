import { isUnrealEngine } from "../../lib/files/unreal.ts";
import { normalizePath } from "../../lib/files/safe-path.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords, type MakerWordsShape } from "../../lib/words/maker/index.ts";

const w = inAsked(language => pickMakerWords(language).gameFiles);
export const MAX_GAME_BYTES = 500_000_000;
export const MAX_GAME_FILES = 1_500;
export const MAX_FILE_BYTES = 50_000_000;
/** Unreal's engine is one file of about 140 MB, and its .br copy goes out as about 26 MB. GitHub takes no file over 100 MB, so it comes in a .zip. */
export const MAX_UNREAL_FILE_BYTES = 200_000_000;

export interface PulledFile {
  path: string;
  size: number;
  kind: "file" | "link" | "lfs";
}

const count = (n: number, language = asked()) => n.toLocaleString(language === "en" ? "en-US" : language);
export const megabytes = (bytes: number, language = asked()) => `${count(Math.ceil(bytes / 1_000_000), language)} MB`;
export const isMissingIndexHtml = (problem: string) => problem === w.noIndex;

export function safePath(raw: string) {
  const normalized = normalizePath(raw);
  return normalized && [...normalized].length <= 300 ? normalized : null;
}

/** Whoever asked reads it in their language. What the game keeps is in English, and `refusalFor` says it to whoever reads it there. */
export function refusal(say: (words: MakerWordsShape["gameFiles"], language: string) => string) {
  const [problem, kept] = [asked(), "en"].map(language => say(pickMakerWords(language).gameFiles, language)) as [
    string,
    string,
  ];
  return { ok: false as const, problem, kept };
}

/**
 * Programs for a computer or a phone. No browser runs one, so a game has no use for it, and nobody should be able to hand one round from Ruken.
 * `.dll` and scripts like `.sh` and `.bat` are let in: .NET games load the first, and many projects on GitHub have the others.
 */
const PROGRAM = /\.(?:exe|msi|msix|scr|vbs|lnk|jar|apk|aab|ipa|dmg|pkg|deb|rpm|appimage)$/i;

export function checkGameFiles(files: readonly PulledFile[], indexHtml: string | null) {
  const refuse = refusal;
  if (!files.length) return refuse(w => w.noFolder);
  if (indexHtml === null) return refuse(w => w.noIndex);
  const link = files.find(file => file.kind === "link");
  if (link) return refuse(w => w.link(link.path));
  const lfs = files.find(file => file.kind === "lfs");
  if (lfs) return refuse(w => w.lfs(lfs.path));
  const program = files.find(file => PROGRAM.test(file.path));
  if (program) return refuse(w => w.program(program.path));
  const names = new Set<string>();
  for (const file of files) {
    const name = safePath(file.path);
    if (!name || names.has(name)) return refuse(w => w.name(file.path.replaceAll("\0", "�")));
    names.add(name);
  }
  if (files.length > MAX_GAME_FILES)
    return refuse((w, language) => w.count(count(files.length, language), count(MAX_GAME_FILES, language)));
  const most = files.some(file => isUnrealEngine(file.path)) ? MAX_UNREAL_FILE_BYTES : MAX_FILE_BYTES;
  const big = files.find(file => file.size > most);
  if (big) return refuse((w, language) => w.size(big.path, megabytes(big.size, language), megabytes(most, language)));
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_GAME_BYTES)
    return refuse((w, language) => w.total(megabytes(totalBytes, language), megabytes(MAX_GAME_BYTES, language)));
  const slash = /\b(?:src|href)\s*=\s*["'](\/(?!\/)[^"'\s>]+)["']/i.exec(indexHtml)?.[1];
  if (slash) return refuse(w => w.slash(slash));
  return { ok: true as const, fileCount: files.length, totalBytes };
}

const REFUSALS = [
  "noFolder",
  "noIndex",
  "link",
  "lfs",
  "name",
  "count",
  "size",
  "total",
  "slash",
  "program",
  "room",
] as const;
/** Letters no path has, to find where an English sentence says what. */
const MARKS = ["\uE000", "\uE001", "\uE002"];

/** Why a game's files were refused, which it keeps in English, as whoever asked reads it. A sentence we don't know stays as it is. */
export function refusalFor(kept: string) {
  const english = pickMakerWords("en"),
    theirs = pickMakerWords(asked());
  if (kept === english.questions.noPull) return theirs.questions.noPull;
  for (const which of REFUSALS) {
    const say = english.gameFiles[which] as string | ((...said: string[]) => string),
      theirWords = theirs.gameFiles[which] as typeof say;
    if (typeof say === "string" || typeof theirWords === "string") {
      if (kept === say) return theirs.gameFiles[which] as string;
      continue;
    }
    // Only this one says a path again without its first letter.
    const start = which === "slash" ? "/" : "",
      shape = say(...MARKS.map(mark => start + mark)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const parts = MARKS.reduce(
      (all, mark, n) => all.replace(mark, `(?<said${n}>.+)`).replaceAll(mark, `\\k<said${n}>`),
      shape,
    );
    const said = new RegExp(`^${parts}$`, "su").exec(kept)?.groups;
    if (said)
      return theirWords(
        ...Object.values(said).map((one, n) =>
          which === "count" || which === "total" || which === "room" || (which === "size" && n)
            ? one.replace(/^[\d,]+/, number => count(+number.replaceAll(",", "")))
            : start + one,
        ),
      );
  }
  return kept;
}
