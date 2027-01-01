import type { PageServerLoad } from "./$types";
import { payPage, payWays } from "../../../../features/money/money.ts";
import { backOf, payer } from "../payer.server.ts";

export const load: PageServerLoad = async event => {
  const { userId, sessionId } = payer(event);
  // The ID check can end long after its form does, and nothing tells Ruken. When the provider can't be asked, what it said last stays.
  const asked = await payWays(event.locals.root).look({ userId, sessionId });
  return {
    menu: "computer",
    how: await payPage(userId),
    down: asked.outcome === "down" && asked.check,
    home: await backOf(userId),
  };
};
