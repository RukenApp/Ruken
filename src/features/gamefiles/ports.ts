import type { Clock } from "../../lib/clock.ts";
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

export interface GitHub {
  commitOf(repo: string, branch: string | null, expected?: bigint): Promise<string>;
  tarball(repo: string, sha: string, expected?: bigint): Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;
  installationOf(repo: string): Promise<bigint | null>;
  branchesOf(repo: string, expected?: bigint): Promise<string[]>;
}

export interface Target {
  id: string;
  publicId: string;
  makerUserId: string;
  changedAt: Date | null;
  send: boolean;
  repoFullName: string;
  repoBranch: string | null;
  repoFolder: string;
  connectHosts: string[];
  playsOffline: boolean | null;
}

export interface GameFile { path: string; bytes: number; contentType: string }
export interface Pull { id: string; commitSha: string; fileCount: number; totalBytes: number }

export interface PullStore {
  refuse(problem: string): Promise<void>;
  land(pull: Pull, files: GameFile[], scan: ReturnType<typeof scanFiles>): Promise<void>;
}

export interface GameFilesRepository {
  connected(userId: string): Promise<boolean>;
  remember(userId: string, connections: Connection[]): Promise<void>;
  repositories(userId: string): Promise<Connection["repositories"]>;
  installation(userId: string, repo: string): Promise<bigint | null>;
  files(pullId: string): Promise<GameFile[]>;
  makerReport(userId: string, pullId: string): Promise<{
    fileCount: number; totalBytes: number; unlistedHosts: string[];
  } | null>;
  staffScan(pullId: string): Promise<{
    outsideHosts: string[]; unlistedHosts: string[]; flags: string[]; saidOffline: boolean | null; scannedAt: Date;
  } | null>;
  withPull<T>(target: Target, clock: Clock, work: (store: PullStore) => Promise<T>): Promise<T>;
}
