import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf } from "../../../features/accounts/accounts.ts";

export const POST: RequestHandler = async ({ locals, request }) =>
  new Response(null, { status: (await accountsOf(locals.root).webhook(request)) ? 200 : 400 });
