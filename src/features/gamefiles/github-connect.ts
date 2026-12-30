import { createHmac, timingSafeEqual } from "node:crypto";
import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { RESERVED_GAME_SLUGS, slugProblem } from "../games/games.ts";
import { githubOf } from "./github.ts";
import { gameFilesRepository } from "./repository.ts";

function mac(payload: string, secret: string) {
  return createHmac("sha256", secret)
    .update("ruken-github-state-v1:" + payload)
    .digest("base64url");
}

export function sealState(userId: string, issuedAt: number, secret: string, game: string | null = null) {
  if (!game || slugProblem(game) || RESERVED_GAME_SLUGS.has(game)) game = null;
  const payload = Buffer.from(JSON.stringify({ userId, issuedAt, game })).toString("base64url");
  return payload + "." + mac(payload, secret);
}

export function openState(value: string | null, makers: readonly string[], now: number, secret: string) {
  const [payload, signature, extra] = (value ?? "").split(".");
  if (!payload || !signature || extra !== undefined || !secret) return;
  const expected = Buffer.from(mac(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return;
  const sealed = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
    userId: string;
    issuedAt: number;
    game: string | null;
  };
  const age = now - sealed.issuedAt;
  if (makers.includes(sealed.userId) && age >= 0 && age <= 3_600_000)
    return { userId: sealed.userId, game: sealed.game };
}

type Root = Pick<AppRoot, "auth" | "github">;

export async function startGitHub(root: Root, userId: string, params: URLSearchParams, clock = systemClock) {
  const github = await githubOf(root, clock);
  const state = sealState(userId, clock.epochMs(), root.auth.secret, params.get("game"));
  return github.address(state, params.get("install") === "1");
}

/** `makers` is everyone the person may act for: what they came back with is kept for the one who asked. */
export async function finishGitHub(
  root: Root,
  makers: readonly string[],
  params: URLSearchParams,
  clock = systemClock,
) {
  const state = openState(params.get("state"), makers, clock.epochMs(), root.auth.secret);
  const code = params.get("code");
  if (!state || !code) return null;
  const github = await githubOf(root, clock);
  const connections = await github.connectionOf(code);
  await gameFilesRepository().remember(state.userId, connections);
  return state.game ? "/make/" + state.game + "/files" : "/make";
}
