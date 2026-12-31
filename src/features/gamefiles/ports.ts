import type { Clock } from "../../lib/clock.ts";
import type { Hand } from "../games/games.browser.ts";
import type { scanFiles } from "./scan.ts";

export interface Connection {
  installationId: bigint;
  accountLogin: string;
  repositories: { fullName: string; defaultBranch: string }[];
}

export interface GitHubConnect {
  address(state: string, install: boolean): string;
  connectionOf(code: string): Promise<Connection[]>;
}

/** `title` is the first line that was written about it, or null when nothing was. */
export interface Commit {
  sha: string;
  title: string | null;
  at: string;
}

export interface GitHub {
  /** The newest commit there is. */
  commitOf(repo: string, branch: string | null, expected?: bigint): Promise<Commit>;
  tarball(repo: string, sha: string, expected?: bigint): Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;
  installationOf(repo: string): Promise<bigint | null>;
  branchesOf(repo: string, expected?: bigint): Promise<string[]>;
}

export interface Target {
  /** Whoever on a studio's team brings the files in. Their place is asked again before they land. */
  hand?: Hand;
  id: string;
  publicId: string;
  makerUserId: string;
  changedAt: Date | null;
  send: boolean;
  repoFullName: string | null;
  repoBranch: string | null;
  repoFolder: string;
  connectHosts: string[];
  playsOffline: boolean | null;
}

export interface GameFile {
  path: string;
  bytes: number;
  contentType: string;
}
export interface Pull {
  id: string;
  /** Null for files from a .zip. */ commitSha: string | null;
  title: string | null;
  fileCount: number;
  totalBytes: number;
}

export interface PullStore {
  refuse(problem: string): Promise<void>;
  land(pull: Pull, files: GameFile[], scan: ReturnType<typeof scanFiles>, zipName?: string): Promise<void>;
}

export interface GameFilesRepository {
  connected(userId: string): Promise<boolean>;
  remember(userId: string, connections: Connection[]): Promise<void>;
  repositories(userId: string): Promise<Connection["repositories"]>;
  installation(userId: string, repo: string): Promise<bigint | null>;
  /** Whether this maker may make another copy of a game's files now. */
  mayCopy(makerUserId: string): Promise<boolean>;
  /** The public ids of all this maker's games, which their files are kept under. */
  gamesOf(makerUserId: string): Promise<string[]>;
  files(pullId: string): Promise<GameFile[]>;
  makerReport(
    userId: string,
    pullId: string,
  ): Promise<{
    fileCount: number;
    totalBytes: number;
    unlistedHosts: string[];
  } | null>;
  /** Where one copy of the files came from, also one from before files were scanned. */
  copied(
    pullId: string,
  ): Promise<{ commitSha: string | null; connectHosts: string[]; scan: { pullId: string } | null } | null>;
  /** What is known about one copy of the files, to make another of it. */
  scanned(
    pullId: string,
  ): Promise<(Omit<Pull, "id"> & { connectHosts: string[]; scan: { outsideHosts: string[]; flags: string[] } }) | null>;
  /** Says again what the scan of these files means, held against new answers. */
  rescan(pullId: string, scan: ReturnType<typeof scanFiles>): Promise<void>;
  staffScan(pullId: string): Promise<{
    outsideHosts: string[];
    unlistedHosts: string[];
    flags: string[];
    saidOffline: boolean | null;
    scannedAt: Date;
  } | null>;
  withPull<T>(target: Target, clock: Clock, work: (store: PullStore) => Promise<T>): Promise<T>;
}
