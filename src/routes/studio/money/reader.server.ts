import { captureException } from "@sentry/sveltekit";
import { error, type RequestEvent } from "@sveltejs/kit";
import { moneyOn, StatementChanged, tellChanged } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";

/** Whoever opens a statement. While nobody can be paid there is no such page, whoever asks. */
export function reader(event: RequestEvent) {
  if (!moneyOn(event.locals.root)) error(404);
  return maker(event, "private, no-store");
}

/** What a money page shows, or null when it didn't load. For someone it isn't there for, it is `404`. */
export async function shown<T>(read: Promise<T | null>): Promise<T | null> {
  let page: T | null;
  try {
    page = await read;
  } catch (cause) {
    // What the database says can hold amounts, so only the kind of it is told. A statement that isn't as it was written is named.
    if (cause instanceof StatementChanged) tellChanged([cause.statement ?? "unknown"]);
    else captureException(new Error("Money didn't load: " + (cause instanceof Error ? cause.name : "unknown")));
    return null;
  }
  return page ?? error(404);
}
