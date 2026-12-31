import { accountsOf } from "../../../features/accounts/accounts.ts";
import { friendsSee } from "../../../features/people/people.ts";
import { privately } from "../../../lib/server/from-here.ts";
import type { RequestHandler } from "./$types";

/** What someone locked out for their age gave and made here, in a file for them alone. */
export const GET: RequestHandler = async ({ locals }) => {
  const { young, root } = locals;
  if (!young) return new Response(null, { status: 404, headers: privately });
  const [details, shown] = await Promise.all([accountsOf(root).details(young.userId), friendsSee(young.userId)]);
  return new Response(JSON.stringify({ ...details, friendsSee: shown }, null, 2), {
    headers: {
      ...privately,
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="ruken-details.json"',
    },
  });
};
