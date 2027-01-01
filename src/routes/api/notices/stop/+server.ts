import type { RequestHandler } from "./$types";
import { fieldsOf } from "../../../../features/actions/actions.ts";
import { stopNews, stopOf } from "../../../../features/notices/notices.ts";
import { emptyPrivately, fromHerePrivately } from "../../../../lib/server/from-here.ts";

/** The button on the page an email's link opens. It takes no account, only the link. */
export const POST: RequestHandler = fromHerePrivately(async ({ request, locals }) => {
  const fields = await fieldsOf(request);
  if (fields instanceof Response) return fields;
  const stop = typeof fields.token === "string" ? stopOf(locals.root, fields.token) : null;
  if (!stop) return emptyPrivately(404);
  await stopNews(stop);
  return emptyPrivately(200);
});
