import { captureException } from "@sentry/sveltekit";
import { fail, redirect } from "@sveltejs/kit";
import { createChecks } from "../../features/checks/checks.ts";
import { asksFor, createGames, makerGames, weekOf } from "../../features/games/games.ts";
import { lookSoon } from "../../features/looks/looks.ts";
import { pageEditor } from "../../features/profiles/profiles.ts";
import { askRow, gameRows } from "../../features/studio/studio.ts";
import { handOf, historyOpen, studiosOpen } from "../../features/studios/studios.ts";
import { keepAs } from "./page/editor.server.ts";
import { maker } from "./studio.server.ts";
import type { Actions, PageServerLoad } from "./$types";
import { needsFromHere } from "../../lib/server/from-here.ts";

export const load: PageServerLoad = async event => {
  const { userId, handle, name } = maker(event);
  const { person, studio } = event.locals;
  const hand = handOf(person?.userId, studio);
  const [games, agreed, acceptance, asks] = await Promise.all([
    makerGames(userId),
    createGames().hasAgreed(userId),
    createChecks(event.locals.root).acceptance(),
    hand && studio?.role !== "numbers" ? asksFor(userId, hand) : [],
  ]);
  // The list still shows when these can't be counted.
  const weeks = await weekOf(games.filter(({ state }) => state === "live").map(({ id }) => id)).catch(
    (cause: unknown) => {
      captureException(cause);
      return undefined;
    },
  );
  const rows = gameRows(games, weeks);
  const profile =
    handle && !rows.length && (!studio || studio.role === "owner")
      ? await pageEditor(userId, event.locals.root.files, event.locals.root).read()
      : null;
  // Their own photo counts while it waits for its check. One we couldn't use does not.
  return {
    keep: keepAs(event),
    rows,
    handle,
    name: profile?.name ?? name,
    pageDone: !!(profile?.own.photo || profile?.oneLine),
    agreed,
    acceptance,
    saved: event.url.searchParams.has("saved"),
    sent: event.url.searchParams.has("sent"),
    moved: event.url.searchParams.has("moved"),
    // Only someone who can own a studio can move a game into one.
    moves:
      studiosOpen(event.locals.root) &&
      person?.ageBand === "adult" &&
      (studio ? studio.role === "owner" : rows.length > 0),
    asks: asks.map(askRow),
    studio:
      studiosOpen(event.locals.root) && (person?.ageBand === "adult" || person?.teams?.length)
        ? { id: studio?.id ?? null, role: studio?.role ?? null }
        : null,
    rooms: historyOpen(event.locals.root),
    first: !!profile && event.url.searchParams.has("maker"),
  };
};

export const actions: Actions = {
  default: async event => {
    needsFromHere(event);
    const { userId } = maker(event);
    const form = await event.request.formData();
    const issue = await pageEditor(userId, event.locals.root.files, event.locals.root).name(
      String(form.get("name") ?? ""),
    );
    if (issue) return fail(400, issue);
    lookSoon(event.locals.root, userId);
    redirect(303, "/make/new");
  },
};
