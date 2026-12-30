import { isSystem, systemOf } from "../../../features/pages/apps/downloads.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ request, url }) => {
  const asked = url.searchParams.get("for");
  return isSystem(asked)
    ? { system: asked, picked: true }
    : { system: systemOf(request.headers.get("user-agent") ?? ""), picked: false };
};
