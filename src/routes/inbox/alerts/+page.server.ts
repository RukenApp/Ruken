import { redirect } from "@sveltejs/kit";
import { alerts, noStore } from "../../../features/inbox/inbox.ts";
import { wantedLanguages } from "../../../features/shell/languages.ts";
import { pickInboxWords } from "../../../lib/words/inbox/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, request, cookies, setHeaders }) => {
  setHeaders({ ...noStore, "x-robots-tag": "noindex" });
  if (!locals.viewer) redirect(303, "/sign-in?next=%2Finbox%2Falerts");
  const languages = [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
  return { title: pickInboxWords(languages).pings.title, menu: true, topRow: false, backTo: "/inbox",
    alerts: await alerts(locals.viewer) };
};
