import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { GameError, historyOf, mayChange } from "../../../../features/games/games.ts";
import { undoLine } from "../../../../features/studio/studio.ts";
import { handOf, historyOpen } from "../../../../features/studios/studios.ts";
import { inAsked } from "../../../../lib/words/asked.ts";
import { pickHistoryWords } from "../../../../lib/words/history/index.ts";
import { bodyOf, noStore } from "../[game]/maker.server.ts";

const wrong = inAsked(language => pickHistoryWords(language).wrong),
  empty = (status: number) => new Response(null, { status, headers: noStore });
const readBy = ({ person, studio }: App.Locals) => ({ personId: person!.userId, edits: studio?.role === "edit" });

/** What comes after a line of the history. */
export const GET: RequestHandler = async ({ url, locals }) => {
  if (!historyOpen(locals.root)) return empty(404);
  if (!locals.viewer) return empty(401);
  const before = Number(url.searchParams.get("before"));
  if (!Number.isInteger(before) || before < 1 || before >= 2 ** 31) return empty(400);
  return json(await historyOf(locals.viewer.userId, readBy(locals), { before }), { headers: noStore });
};

/** `{ undo }`: puts back what one line changed, and answers with the history as it is now. */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!historyOpen(locals.root)) return empty(404);
  if (!locals.viewer) return empty(401);
  const { userId } = locals.viewer;
  try {
    if (!(await mayChange(userId))) throw new GameError(wrong.many, 429);
    const said = await undoLine(
      locals.root.files,
      userId,
      handOf(locals.person?.userId, locals.studio),
      Number((await bodyOf(request)).undo),
    );
    return json({ ...said, list: await historyOf(userId, readBy(locals)) }, { headers: noStore });
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    return json({ problem: error.message }, { status: error.status, headers: noStore });
  }
};
