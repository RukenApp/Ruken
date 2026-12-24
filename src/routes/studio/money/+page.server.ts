import { captureException } from "@sentry/sveltekit";
import { error } from "@sveltejs/kit";
import { moneyOn, moneyPage, type MoneyPage } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  // While nobody can be paid there is no such page, whoever asks.
  if (!moneyOn(event.locals.root)) error(404);
  const { userId } = maker(event, "private, no-store");
  event.depends("studio:money");
  let page: MoneyPage | null;
  try { page = await moneyPage(userId); } catch (cause) {
    // What the database says can hold amounts, so only the kind of it is told.
    captureException(new Error("Money didn't load: " + (cause instanceof Error ? cause.name : "unknown")));
    return { menu: false, page: null };
  }
  if (!page) error(404);
  return { menu: false, page };
};
