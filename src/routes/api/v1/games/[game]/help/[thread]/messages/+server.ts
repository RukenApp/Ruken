import { api, maker } from "../../../../../api.server.ts";
import { lookSoon } from "../../../../../../../../features/looks/looks.ts";
import { apiHelp } from "../../../../help.server.ts";

export const POST = api(async event => {
  const { userId } = await maker(event);
  const { root } = event.locals,
    response = await apiHelp(userId, event.params.game!, event.params.thread!, event.request, undefined, root.looker);
  if (response.ok) lookSoon(root, userId);
  return response;
});
