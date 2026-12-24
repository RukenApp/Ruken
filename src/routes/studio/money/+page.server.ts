import { moneyPage } from "../../../features/money/money.ts";
import { reader, shown } from "./reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = reader(event);
  event.depends("studio:money");
  return { menu: false, page: await shown(moneyPage(userId)) };
};
