import { systemClock } from "../../../lib/clock.ts";
import { pickMoneyWords } from "../../../lib/words/money/index.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { empty } from "../../actions/actions.ts";
import { ANSWER_LONGEST, anyPaid, moneyQuestions, questionsToAnswer } from "../../money/money.ts";
import { lineWords, moneyFormat } from "../../studio/studio.ts";
import { may } from "../jobs.ts";
import { answerOnce, atWork, takeStanding } from "../repository.ts";
import type { QuestionsView } from "./questions.browser.ts";
import { refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { questions: w } = pickMoneyDeskWords("en"), words = pickMoneyWords("en"), format = moneyFormat("en");

/** Money questions, the ones that waited longest first. A statement is written here as its maker reads it, so the page loads none of the makers' words. */
export async function questionsRoom({ staff, userId }: Access): Promise<QuestionsView> {
  const [rows, n, movers] = await Promise.all([moneyQuestions(), questionsToAnswer(), atWork().then(can => can("money_move"))]);
  const { statement: s } = words, person = (name: string | null, percent: number) => s.person(name ?? s.left, format.percent(percent));
  return {
    now: systemClock.epochMs(), can: may(staff.job, staff.ticks, "money_move"), most: ANSWER_LONGEST, n,
    rows: rows.map(({ id, name, line, says, askedAt, whose, held, statement: { month, studio, cents, lines, people } }) => {
      const written = lines.map(one => ({ ...lineWords(one, words, format), key: one.key, game: one.game }));
      const part = people.find(({ key }) => key === line);
      return {
        id, name, says, askedAt: askedAt.toISOString(), month: format.monthYear(month),
        about: held ? w.held : part ? person(part.name, part.percent) : written.find(({ key }) => key === line)?.title ?? line,
        held: held && `${format.price(held.cents)} · ${held.says}`,
        own: whose.includes(userId) && movers.some(one => !whose.includes(one)),
        statement: {
          studio: studio ?? s.left,
          lines: written.map(({ title, game, more }, at) => ({ says: game ? `${title} · ${game}` : title, ...more && { more }, cents: format.price(lines[at]!.cents) })),
          total: { says: s.total(studio ?? s.left), cents: format.price(cents) },
          people: people.map(one => ({ says: person(one.name, one.percent), cents: format.price(one.cents) })),
        },
      };
    }),
  };
}

/** How many questions wait, for the list of money rooms. Null while nobody ever paid. */
export const questionsRow = async (): Promise<number | null> => await anyPaid() ? questionsToAnswer() : null;

/** Answers one question: `{ answer }`. Whoever asked reads it under the line. A press that was refused gets the page as it is now, with why. */
export const answerMoneyQuestion: PressRun = async (access, fields, { params: { question = "" } }) => {
  const answer = typedIn(fields.answer, ANSWER_LONGEST);
  if (!answer || !only(fields, "answer")) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const done = await answerOnce(access.staff, question, answer);
  if (done === "missing") return empty(404);
  const now = await questionsRoom(access);
  return done === "done" ? Response.json(now) : Response.json({ says: w[done], now }, { status: 409 });
};
