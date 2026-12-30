import type { Player } from "../../../features/actions/actions.ts";
import type { RequestEvent } from "@sveltejs/kit";
import { api, maker } from "./api.server.ts";

type Caller = Awaited<ReturnType<typeof maker>>;
export const owner = async ({ service, userId }: Caller): Promise<Player> => ({
  userId,
  ageBand: await service.ageBandOf(userId),
});

export function creator(event: RequestEvent, run: (caller: Caller) => Promise<Response>) {
  return api(async request => run(await maker(request)))(event);
}
