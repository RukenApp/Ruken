import { error, redirect } from "@sveltejs/kit";
import { checkResult, gamePage } from "../../../features/games/games.ts";
import { tries, tryPath } from "../../../features/playtest/playtest.ts";
import { playerFor } from "../../../features/play/play.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, url, setHeaders, getClientAddress }) => {
  setHeaders({ "cache-control": "private, no-store", "referrer-policy": "no-referrer" });
  const { viewer, root } = locals;
  // Asked before anything is looked up, so a stranger learns nothing from a link.
  if (!viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(tryPath(params.token)));
  const tried = await tries(root).open(params.token, viewer);
  const screen = { fullBleed: true, menu: false };
  if (tried.to === "stopped") return { ...screen, stopped: true as const };
  if (tried.to === "missing") error(404);
  const { slug } = tried;
  if (tried.to === "renew") redirect(303, "/make/" + slug + "/try");
  if (tried.to === "own") redirect(303, "/make/" + slug + "/play?from=try");
  if (tried.to === "page") {
    // Someone too young for it isn't told its name.
    if ((await gamePage(slug, viewer)).state !== "ready") error(404);
    redirect(303, "/g/" + slug + (tried.soon ? "?try" : ""));
  }
  const play = await playerFor(root).startPlay({ slug, viewer: { ...viewer, isPlaytester: true, tries: true }, clientAddress: getClientAddress() });
  if (!("refused" in play)) return { ...screen, slug, play };
  if (play.refused === "busy") error(429);
  if (play.refused === "unavailable") error(503);
  if (play.refused === "age-check") {
    const game = await gamePage(slug, viewer);
    if (game.state !== "ready") error(404);
    return { ...screen, slug, gate: { marks: game.marks, initial: url.searchParams.has("checked") ? await checkResult(viewer) : undefined } };
  }
  // The new files are for older people. The game they already test is still theirs.
  redirect(303, "/g/" + slug);
};
