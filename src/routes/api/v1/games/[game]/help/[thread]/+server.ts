import { api, maker } from "../../../../api.server.ts";
import { apiHelp } from "../../../help.server.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  return apiHelp(userId, event.params.game!, event.params.thread!);
});
