import { redirect } from "@sveltejs/kit";
import { startGitHub } from "../../../features/gamefiles/gamefiles.ts";
import { asked } from "../../../lib/words/asked.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname + url.search));
  const target = await startGitHub(locals.root, locals.viewer.userId, url.searchParams).catch(() => null);
  if (!target) return new Response(pickMakerWords(asked()).gameFiles.failed, { status: 503 });
  redirect(303, target, { external: [new URL(target, url).origin] });
};
