import { GameError } from "../../../../../features/games/games.ts";
import {
  askAboutLine,
  moneyOn,
  QUESTION_DAYS,
  QUESTION_LONGEST,
  questionIn,
  QUESTIONS_A_DAY,
  statementPage,
} from "../../../../../features/money/money.ts";
import { askProblem } from "../../../../../features/studio/studio.ts";
import { match } from "../../../../../params/id.ts";
import { readJson } from "../../api.server.ts";
import { onMoney, words } from "../money.server.ts";

/** `{ statement, line, says }`. The line is its number in the statement as the terminal shows it: first its lines, then who shares it. */
export const POST = onMoney(moneyOn, async ({ request }, userId) => {
  const { statement, line, says: typed } = (await readJson(request)) ?? {},
    says = questionIn(typed),
    { ask } = words;
  const page = typeof statement === "string" && match(statement) ? await statementPage(statement, userId) : null;
  if (!page) return null;
  const about = [...page.lines, ...page.people],
    one = typeof line === "number" ? about[line - 1] : undefined;
  if (!one) throw new GameError(ask.which(about.length));
  if (!says)
    throw new GameError(
      typeof typed === "string" && typed.trim().length > QUESTION_LONGEST ? ask.long(QUESTION_LONGEST) : ask.empty,
    );
  const outcome = await askAboutLine(userId, { statement: page.id, line: one.key, says });
  if (outcome === "sent") return { says: ask.sent };
  if (outcome) throw new GameError(askProblem(outcome, words, QUESTION_DAYS, QUESTIONS_A_DAY), 409);
  return null;
});
