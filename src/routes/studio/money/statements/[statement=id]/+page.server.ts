import { statementPage } from "../../../../../features/money/money.ts";
import { gate } from "../../../../../features/creators/creators.ts";
import { reader, shown } from "../../reader.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = reader(event);
  event.depends("studio:money");
  return {
    menu: "computer",
    statement: await shown(statementPage(event.params.statement, userId, undefined, gate(event.locals.root, "pool"))),
  };
};
