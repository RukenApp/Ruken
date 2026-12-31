import { accountsOf } from "../../../features/accounts/accounts.ts";
import { friendsSee } from "../../../features/people/people.ts";
import { mediaAccess, picturesUp } from "../../../features/profiles/profiles.ts";
import { servedTypeFor } from "../../../lib/files/content-types.ts";
import type { FileStore } from "../../../lib/files/store.ts";
import { privately } from "../../../lib/server/from-here.ts";
import type { RequestHandler } from "./$types";

/** One of their own pictures, whole, as an address any browser opens. Null for one they may not see themselves. */
async function pictureOf(files: FileStore, key: string | null, userId: string) {
  if (!key || !(await mediaAccess(key, userId, false))) return null;
  const found = await files.get(key);
  if (!found) return null;
  const bytes = Buffer.from(await new Response(found.body).arrayBuffer());
  return `data:${servedTypeFor(key).contentType};base64,${bytes.toString("base64")}`;
}

/** What someone locked out for their age gave and made here, in a file for them alone. */
export const GET: RequestHandler = async ({ locals }) => {
  const { young, root } = locals;
  if (!young) return new Response(null, { status: 404, headers: privately });
  const { userId } = young;
  const [details, shown, up] = await Promise.all([
    accountsOf(root).details(userId),
    friendsSee(userId),
    picturesUp(userId),
  ]);
  const picture = await pictureOf(root.files, up.photo, userId),
    banner = await pictureOf(root.files, up.banner, userId);
  return new Response(JSON.stringify({ ...details, friendsSee: shown, picture, banner }, null, 2), {
    headers: {
      ...privately,
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="ruken-details.json"',
    },
  });
};
