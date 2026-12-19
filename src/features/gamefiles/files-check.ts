import { normalizePath } from "../../lib/files/safe-path.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";

const w = pickMakerWords("en").gameFiles;
export const MAX_GAME_BYTES = 500_000_000;
export const MAX_GAME_FILES = 1_500;
export const MAX_FILE_BYTES = 50_000_000;

export interface PulledFile {
  path: string;
  size: number;
  kind: "file" | "link" | "lfs";
}

const count = (n: number) => n.toLocaleString("en-US");
export const megabytes = (bytes: number) => `${count(Math.ceil(bytes / 1_000_000))} MB`;
export const isMissingIndexHtml = (problem: string) => problem === w.noIndex;

export function safePath(raw: string) {
  const normalized = normalizePath(raw);
  return normalized && [...normalized].length <= 300 ? normalized : null;
}

export function checkGameFiles(files: readonly PulledFile[], indexHtml: string | null) {
  const refuse = (problem: string) => ({ ok: false as const, problem });
  if (!files.length) return refuse(w.noFolder);
  if (indexHtml === null) return refuse(w.noIndex);
  const link = files.find(file => file.kind === "link");
  if (link) return refuse(w.link(link.path));
  const lfs = files.find(file => file.kind === "lfs");
  if (lfs) return refuse(w.lfs(lfs.path));
  const names = new Set<string>();
  for (const file of files) {
    const name = safePath(file.path);
    if (!name || names.has(name)) return refuse(w.name(file.path.replaceAll("\0", "�")));
    names.add(name);
  }
  if (files.length > MAX_GAME_FILES) return refuse(w.count(count(files.length), count(MAX_GAME_FILES)));
  const big = files.find(file => file.size > MAX_FILE_BYTES);
  if (big) return refuse(w.size(big.path, megabytes(big.size), megabytes(MAX_FILE_BYTES)));
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_GAME_BYTES) return refuse(w.total(megabytes(totalBytes), megabytes(MAX_GAME_BYTES)));
  const slash = /\b(?:src|href)\s*=\s*["'](\/(?!\/)[^"'\s>]+)["']/i.exec(indexHtml)?.[1];
  if (slash) return refuse(w.slash(slash));
  return { ok: true as const, fileCount: files.length, totalBytes };
}
