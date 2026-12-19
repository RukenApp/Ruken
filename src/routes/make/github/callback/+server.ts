import { redirect } from "@sveltejs/kit";
import { finishGitHub } from "../../../../features/gamefiles/gamefiles.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent("/make/github"));
  const target = await finishGitHub(locals.root, locals.viewer.userId, url.searchParams).catch(() => null);
  if (!target) return new Response(pickMakerWords("en").gameFiles.failed, { status: 400 });
  redirect(303, target);
};
