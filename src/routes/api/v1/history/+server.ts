import { GameError, historyOf, mayChange } from "../../../../features/games/games.ts";
import { typedLines, undoLine } from "../../../../features/studio/studio.ts";
import { historyOpen } from "../../../../features/studios/studios.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { pickHistoryWords } from "../../../../lib/words/history/index.ts";
import { pickStudiosWords } from "../../../../lib/words/studios/index.ts";
import { api, maker, problem, readJson } from "../api.server.ts";

const w = pickHistoryWords("en"),
  { role } = pickStudiosWords("en");
/** The number of a line. */
const lineNumber = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value > 0 && value < 2 ** 31 ? value : null;

/** What was changed for the maker they work for, 40 lines at a time. `game` keeps to one game and `before` goes on after that line. */
export const GET = api(async event => {
  const { userId, personId, hand } = await maker(event),
    { searchParams } = event.url;
  if (!historyOpen(event.locals.root)) return problem(404, w.wrong.closed);
  const game = searchParams.get("game") ?? undefined,
    asked = searchParams.get("before"),
    before = asked === null ? undefined : lineNumber(Number(asked));
  if (before === null) return problem(400, w.wrong.closed);
  const list = await historyOf(userId, { personId, edits: !!hand?.edits }, { game, before });
  return Response.json({
    changes: typedLines(list, systemClock.epochMs(), w, role, "en"),
    more: list.more,
    none: w.cli.none,
  });
});

/** `{ undo }`: puts back what one line changed. An Owner's alone. */
export const POST = api(async event => {
  const { userId, hand } = await maker(event);
  if (!historyOpen(event.locals.root)) return problem(404, w.wrong.closed);
  const id = lineNumber((await readJson(event.request))?.undo);
  if (!id) return problem(404, w.wrong.closed);
  if (!(await mayChange(userId))) throw new GameError(w.wrong.many, 429);
  const { atOnce } = await undoLine(event.locals.root.files, userId, hand, id);
  return Response.json({ said: atOnce ? w.undo.done : w.cli.undone });
});
