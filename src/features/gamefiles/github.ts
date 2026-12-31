import { createSign } from "node:crypto";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { WAIT_BUDGET_MS, waitBudget } from "../../lib/machines/budget.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "../games/games.ts";
import type { Connection, GitHub, GitHubConnect } from "./ports.ts";

const w = inAsked(language => pickMakerWords(language).gameFiles),
  questions = inAsked(language => pickMakerWords(language).questions);
const MAX_INSTALLATIONS = 100;
const MAX_REPOSITORIES = 300;
const web = "https://github.com";
const api = "https://api.github.com";
const unavailable = () => new GameError(w.unavailable, 503, "files");

export const lfsPointer = "version https://git-lfs.github.com/spec/v1";

type Send = (url: string, init: RequestInit) => Promise<Response>;

export async function githubOf(
  root: Pick<AppRoot, "auth" | "github">,
  clock = systemClock,
  send: Send = fetch,
): Promise<GitHub & GitHubConnect> {
  if (!root.auth.production) {
    const { fakeGitHub } = await import("./fake-github.ts");
    return fakeGitHub();
  }
  const settings = root.github;
  if (
    !settings ||
    !root.auth.secret ||
    ![settings.appId, settings.appSlug, settings.clientId, settings.clientSecret, settings.privateKey].every(value =>
      value?.trim(),
    )
  )
    throw unavailable();
  return realGitHub(settings, clock, send);
}

type Settings = NonNullable<AppRoot["github"]>;

function appToken(settings: Settings, clock: Clock) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(clock.epochMs() / 1000);
  const head = encode({ alg: "RS256", typ: "JWT" });
  const body = encode({ iss: settings.appId, iat: now - 60, exp: now + 540 });
  const data = head + "." + body;
  try {
    return data + "." + createSign("RSA-SHA256").update(data).sign(settings.privateKey, "base64url");
  } catch {
    throw unavailable();
  }
}

type Fields = Record<string, unknown>;
function object(value: unknown): Fields {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw unavailable();
  return value as Fields;
}
function string(value: unknown) {
  if (typeof value !== "string" || !value) throw unavailable();
  return value;
}
function idOf(value: unknown) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw unavailable();
  return BigInt(value);
}
async function json(response: Response): Promise<unknown> {
  if (!response.ok) throw unavailable();
  return response.json().catch(() => {
    throw unavailable();
  });
}

function realGitHub(settings: Settings, clock: Clock, send: Send): GitHub & GitHubConnect {
  /** The time is for the answer to begin and, but for a game's files, to end: those are as big as the game. */
  async function request(url: string, token?: string, body?: object, files = false) {
    const late = new AbortController(),
      limit = setTimeout(() => {
        late.abort();
      }, WAIT_BUDGET_MS);
    try {
      return await send(url, {
        signal: files ? late.signal : waitBudget(),
        method: body ? "POST" : "GET",
        redirect: "manual",
        headers: {
          accept: "application/json",
          "user-agent": "ruken",
          ...(token && { authorization: "Bearer " + token }),
          ...(body && { "content-type": "application/json" }),
        },
        ...(body && { body: JSON.stringify(body) }),
      });
    } catch {
      throw unavailable();
    } finally {
      clearTimeout(limit);
    }
  }

  async function list(path: string, field: string, token: string, limit: number) {
    const all: Fields[] = [];
    for (let page = 1; all.length < limit; page++) {
      const response = await request(api + path + "?per_page=100&page=" + page, token);
      const rows = object(await json(response))[field];
      if (!Array.isArray(rows)) throw unavailable();
      if (!rows.length) return all;
      all.push(...rows.slice(0, limit - all.length).map(object));
      if (!/rel="next"/.test(response.headers.get("link") ?? "")) return all;
    }
    return all;
  }

  async function installationOf(repo: string) {
    if (!/^[\w.-]{1,39}\/[\w.-]{1,100}$/.test(repo) || repo.split("/").some(part => /^\.+$/.test(part)))
      throw new GameError(questions.repo);
    const response = await request(api + "/repos/" + repo + "/installation", appToken(settings, clock));
    if (response.status === 404) return null;
    return idOf(object(await json(response)).id);
  }

  async function tokenFor(repo: string, expected?: bigint) {
    const id = await installationOf(repo);
    if (!id || (expected !== undefined && id !== expected)) throw new GameError(w.notVisible, 403, "files");
    const response = await request(api + "/app/installations/" + id + "/access_tokens", appToken(settings, clock), {
      repositories: [repo.split("/")[1]],
      permissions: { contents: "read" },
    });
    return string(object(await json(response)).token);
  }

  return {
    installationOf,
    address(state, install) {
      const url = new URL(
        install ? "/apps/" + encodeURIComponent(settings.appSlug) + "/installations/new" : "/login/oauth/authorize",
        web,
      );
      if (!install) url.searchParams.set("client_id", settings.clientId);
      url.searchParams.set("state", state);
      return url.href;
    },
    async connectionOf(code) {
      const response = await request(web + "/login/oauth/access_token", undefined, {
        code,
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
      });
      const token = string(object(await json(response)).access_token);
      const connections: Connection[] = [];
      let remaining = MAX_REPOSITORIES;
      for (const row of await list("/user/installations", "installations", token, MAX_INSTALLATIONS)) {
        const installationId = idOf(row.id);
        const accountLogin = string(object(row.account).login);
        const repos = await list(
          "/user/installations/" + installationId + "/repositories",
          "repositories",
          token,
          remaining,
        );
        remaining -= repos.length;
        connections.push({
          installationId,
          accountLogin,
          repositories: repos.map(r => ({
            fullName: string(r.full_name),
            defaultBranch: string(r.default_branch),
          })),
        });
      }
      return connections;
    },
    async branchesOf(repo, expected) {
      const response = await request(api + "/repos/" + repo + "/branches?per_page=100", await tokenFor(repo, expected));
      const branches = await json(response);
      if (!Array.isArray(branches)) throw unavailable();
      return branches.map(branch => string(object(branch).name));
    },
    async commitOf(repo, branch, expected) {
      const ref = branch ?? "HEAD";
      const parts = ref.split("/");
      if (ref.length > 200 || ref.includes("..") || parts.some(part => !part || part === "."))
        throw new GameError(questions.branch);
      const token = await tokenFor(repo, expected);
      // The list of commits leaves out what changed in each, which can be huge.
      const response = await request(
        api + "/repos/" + repo + "/commits?per_page=1" + (branch ? "&sha=" + encodeURIComponent(branch) : ""),
        token,
      );
      if (response.status === 409) throw new GameError(w.empty, 400, "files");
      if ([404, 422].includes(response.status)) throw new GameError(branch ? w.noBranch : w.noGame, 400, "files");
      const rows = await json(response);
      if (!Array.isArray(rows) || !rows.length) throw unavailable();
      const row = object(rows[0]),
        commit = object(row.commit),
        sha = string(row.sha),
        at = string(object(commit.committer).date);
      if (!/^[a-f0-9]{40}$/.test(sha) || Number.isNaN(Date.parse(at))) throw unavailable();
      const title =
        typeof commit.message === "string"
          ? commit.message
              .trim()
              .split(/[\r\n]/)[0]!
              .trim()
          : "";
      return { sha, at, title: [...title].slice(0, 100).join("") || null };
    },
    async tarball(repo, sha, expected) {
      if (!/^[a-f0-9]{40}$/.test(sha)) throw unavailable();
      const token = await tokenFor(repo, expected);
      let response = await request(api + "/repos/" + repo + "/tarball/" + sha, token, undefined, true);
      if (response.status === 302) {
        const location = URL.parse(response.headers.get("location") ?? "");
        if (location?.origin !== "https://codeload.github.com") throw unavailable();
        response = await request(location.href, undefined, undefined, true);
      }
      if (!response.ok || !response.body) throw unavailable();
      return response.body;
    },
  };
}
