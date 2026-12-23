import { api, maker } from "../../../../../../../api.server.ts";
import { apiHelp } from "../../../../../../help.server.ts";

export const POST = api(async event => {
  const { userId } = await maker(event);
  const { game, thread, message } = event.params;
  return apiHelp(userId, game!, thread!, event.request, message);
});
