import type { RequestHandler } from "./$types";
import { actionRepository, command, readSwitch } from "../../../../../features/actions/actions.ts";
import { signedIn } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedIn(async ({ request }, viewer) => {
  return command(request, readSwitch, (id, on) => actionRepository().save(viewer, id, { kind: "learning", on }));
});
