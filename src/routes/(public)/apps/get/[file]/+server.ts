// One of Ruken's own apps, as a file to keep. Only a listed file has an address here, so nothing else in the store can be asked for.
import type { RequestHandler } from "@sveltejs/kit";
import { downloadNamed, keyOf } from "../../../../../features/pages/apps/downloads.ts";
import { missing, sendFile } from "../../../../../lib/files/send.ts";

export const GET: RequestHandler = ({ locals, params, request }) => {
  const found = downloadNamed(params.file ?? "");
  if (!found) return missing();
  // The name stays the same when the version changes, so a copy is kept only for a short while.
  return sendFile(locals.root.files, keyOf(found), request, { "cache-control": "public, max-age=300", "content-disposition": `attachment; filename="${found.file}"` });
};

export const HEAD = GET;
