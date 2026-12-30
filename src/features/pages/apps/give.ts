// One of Ruken's own apps, as a file to keep. Only a listed file has an address, so nothing else in the store can be asked for.
import { missing, sendFile } from "../../../lib/files/send.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { downloadNamed, downloads, keyOf } from "./downloads.ts";

export function giveApp(
  files: FileStore,
  name: string,
  request: Request,
  offered = downloads,
): Promise<Response> | Response {
  const found = downloadNamed(name, offered);
  if (!found) return missing();
  // The name stays the same when the version changes, so a kept copy is always asked about again. The answer can carry a reader's
  // refreshed sign-in cookie, so nothing in between may keep it.
  return sendFile(files, keyOf(found), request, {
    "cache-control": "private, no-cache",
    "content-disposition": `attachment; filename="${found.file}"`,
  });
}
