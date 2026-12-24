import { error, type RequestEvent } from "@sveltejs/kit";
import { moneyOn } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";

/** Whoever opens a page about how they are paid. While nobody can be paid there is no such page, whoever asks. */
export function payer(event: RequestEvent) {
  if (!moneyOn(event.locals.root)) error(404);
  return maker(event, "private, no-store");
}
