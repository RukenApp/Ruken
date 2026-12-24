import type { PageServerLoad } from "./$types";
import { payWays, taxForm } from "../../../../features/money/money.ts";
import { backOf, payer } from "../payer.server.ts";

export const load: PageServerLoad = async event => {
  const { userId, sessionId } = payer(event);
  // The tax company tells Ruken nothing by itself. When it can't be asked, what it said last stays.
  await payWays(event.locals.root).look({ userId, sessionId });
  return { menu: false, form: await taxForm(userId), home: await backOf(userId) };
};
