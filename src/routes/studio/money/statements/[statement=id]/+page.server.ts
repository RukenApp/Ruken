import { statementPage } from "../../../../../features/money/money.ts";
import { reader, shown } from "../../reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = reader(event);
  event.depends("studio:money");
  return { menu: false, statement: await shown(statementPage(event.params.statement, userId)) };
};
