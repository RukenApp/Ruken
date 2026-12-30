import { error, type RequestEvent } from "@sveltejs/kit";
import { moneyOn, moneyOpens } from "../../../features/money/money.ts";
import { maker } from "../../make/studio.server.ts";

/** Whoever opens a page about how they are paid. While nobody can be paid there is no such page, whoever asks. */
export function payer(event: RequestEvent) {
  if (!moneyOn(event.locals.root)) error(404);
  return maker(event, "private, no-store");
}
/** Where those pages go back to: Money, or the Studio for someone Money doesn't open for. Both the delete card and a link of their own can bring them here. */
export const backOf = async (userId: string) =>
  (await moneyOpens(userId)) ? ("/studio/money" as const) : ("/studio" as const);
