import { accountsOf } from "../../../../../features/accounts/accounts.ts";
import { api, problem, readJson } from "../../api.server.ts";
import type { RequestHandler } from "@sveltejs/kit";

// The computer asks whether Yes was pressed. 202 means not yet. With a Yes it gets its key, once.
export const POST: RequestHandler = api(async ({ locals, request }) => {
  const body = await readJson(request);
  const code = typeof body?.code === "string" ? body.code : "";
  const deviceSecret = typeof body?.deviceSecret === "string" ? body.deviceSecret : "";
  const services = accountsOf(locals.root);
  const finished = await services.finishSignIn({ code, deviceSecret });
  switch (finished.status) {
    case "waiting":
      return Response.json({ waiting: true }, { status: 202 });
    case "slow":
      return problem(429, finished.problem);
    case "no":
      return problem(403, finished.problem);
    case "gone":
      return problem(404, finished.problem);
    case "yes":
      return Response.json({ key: finished.key, ...(await services.whoIs(finished.userId)) });
  }
});
