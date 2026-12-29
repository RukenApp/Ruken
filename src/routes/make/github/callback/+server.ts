import { redirect } from "@sveltejs/kit";
import { ownsAs } from "../../../../features/accounts/accounts.ts";
import { finishGitHub } from "../../../../features/gamefiles/gamefiles.ts";
import { asked } from "../../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.person) redirect(303, "/sign-in?next=" + encodeURIComponent("/make/github"));
  const target = await finishGitHub(locals.root, ownsAs(locals.person), url.searchParams).catch(() => null);
  if (!target) return new Response(pickMakerWords(asked()).gameFiles.failed, { status: 400 });
  redirect(303, target);
};
