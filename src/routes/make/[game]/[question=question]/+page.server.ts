import { captureException } from "@sentry/sveltekit";
import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { testPlayPullId } from "../../../../features/games/games.ts";
import { editorValues, myEditions } from "../../../../features/studio/studio.ts";
import { chicagoDayOf, systemClock } from "../../../../lib/clock.ts";
import { owned } from "../../studio.server.ts";
import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { game, games, userId } = await owned(event, event.params.game);
  const { question } = event.params,
    edits = !!game.hand?.edits;
  // An Owner adds its files, so someone who can edit goes past that question.
  if (question === "files" && edits) redirect(303, `/make/${game.slug}/${game.state === "draft" ? "clips" : "page"}`);
  const initial = editorValues(game);
  if (question === "files") {
    const host = event.url.searchParams.get("host");
    const pull = testPlayPullId(game);
    if (host !== null && pull) {
      const report = await gameFilesOf(event.locals.root).makerReport(userId, pull);
      const add = report?.unlistedHosts[Number(host)];
      if (add && !initial.hosts.split("\n").includes(add))
        initial.hosts = [initial.hosts, add].filter(Boolean).join("\n");
    }
    if (host !== null || game.state === "live" || game.toFix.includes("files")) initial.copied = false;
  }
  return {
    menu: false,
    question,
    initial,
    today: chicagoDayOf(systemClock.epochMs()),
    projects: question === "files" ? await gameFilesOf(event.locals.root).repositories(userId) : [],
    editions:
      question === "files" && game.state !== "taken_down"
        ? await myEditions(game).catch((cause: unknown) => {
            captureException(cause);
            return null;
          })
        : undefined,
    edits,
    agreed: question === "when" && (edits || (await games.hasAgreed(userId))),
    returnTo: event.url.searchParams.has("page") ? "/page" : event.url.searchParams.has("check") ? "/check" : "",
    onechange: event.url.searchParams.has("onechange") || game.state !== "draft",
  };
};
