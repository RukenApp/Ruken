import { accountsOf, COMPUTER_WORDS } from "../../../../../features/accounts/accounts.ts";
import { api, problem, readJson } from "../../api.server.ts";
import type { RequestHandler } from "@sveltejs/kit";

// A computer asks to be let in. It gets a code to show the maker and a secret to keep to itself; no key yet. Where the
// ask came from is read from the request here, never from what the computer says, and shown to the maker beside Yes.
export const POST: RequestHandler = api(async ({ locals, request, url, getClientAddress }) => {
  const body = await readJson(request);
  const name = typeof body?.name === "string" ? body.name : "";
  const service = accountsOf(locals.root);
  const started = await service.startSignIn({
    name,
    startedFrom: locals.root.placeOf(request),
    clientAddress: getClientAddress(),
  });
  if (!started.ok) return problem(started.status, started.problem);
  return Response.json({
    code: started.code,
    deviceSecret: started.deviceSecret,
    // Where the maker types the code and presses Yes. The code is never in it: a link with one could come from anybody.
    link: `${url.origin}/me/link`,
    secondsLeft: Math.round((started.expiresAt.getTime() - service.clock.epochMs()) / 1000),
    wait: COMPUTER_WORDS.slowDown,
  });
});
