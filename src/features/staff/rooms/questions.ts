import { systemClock } from "../../../lib/clock.ts";
import { pickMoneyWords } from "../../../lib/words/money/index.ts";
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { empty } from "../../actions/actions.ts";
import { ANSWER_LONGEST, anyPaid, moneyQuestions, questionsToAnswer, tellChanged } from "../../money/money.ts";
import { earnedTitle, lineTitle, lineWords, moneyFormat } from "../../studio/studio.ts";
import { may } from "../jobs.ts";
import { answerOnce, atWork, takeStanding } from "../repository.ts";
import type { QuestionsView } from "./questions.browser.ts";
import { refusal } from "./record.ts";
import { only, typedIn } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { questions: w } = pickMoneyDeskWords("en"),
  words = pickMoneyWords("en"),
  format = moneyFormat("en");

/** Money questions, the ones that waited longest first and the reader's own last. A statement is written here as its maker reads it, so the page loads none of the makers' words. */
export async function questionsRoom({ staff, userId, pool }: Access): Promise<QuestionsView> {
  const [{ rows, missing }, n, movers] = await Promise.all([
    moneyQuestions(userId, pool),
    questionsToAnswer(pool),
    atWork().then(can => can("money_move")),
  ]);
  tellChanged(missing.statements);
  const { statement: s } = words,
    person = ({ name, percent }: { name: string | null; percent: number }) =>
      s.person(name ?? s.left, format.percent(percent));
  return {
    now: systemClock.epochMs(),
    can: may(staff.job, staff.ticks, "money_move"),
    most: ANSWER_LONGEST,
    n,
    missing: missing.questions,
    rows: rows.map(
      ({
        id,
        name,
        line,
        says,
        askedAt,
        whose,
        theirs,
        held,
        earned,
        statement: { month, studio, cents, lines, people },
      }) => {
        const asked = (key: string) => key === line && { asked: true as const };
        const made =
          earned?.map(one => ({ says: earnedTitle(one, words), cents: format.price(one.cents), ...asked(one.key) })) ??
          lines.map(one => ({
            says: lineTitle(one, words, format),
            more: lineWords(one, words, format).more,
            cents: format.price(one.cents),
            ...asked(one.key),
          }));
        const parts = people.map(one => ({ says: person(one), cents: format.price(one.cents), ...asked(one.key) }));
        return {
          id,
          name,
          ...(earned && { posting: true as const }),
          studio: theirs ? null : (studio ?? s.left),
          says,
          askedAt: askedAt.toISOString(),
          month: format.monthYear(month),
          about: held ? w.held : ([...made, ...parts].find(one => one.asked)?.says ?? line),
          held: held && `${format.price(held.cents)} · ${words.held.reasons[held.says]}`,
          own: whose.includes(userId) && (!!earned || movers.some(one => !whose.includes(one))),
          statement: {
            studio: earned ? words.earned.title : (studio ?? s.left),
            lines: made,
            people: parts,
            total: { says: earned ? words.earned.total : s.total(studio ?? s.left), cents: format.price(cents) },
          },
        };
      },
    ),
  };
}

/** How many questions wait, for the list of money rooms. Null while nobody ever paid. */
export const questionsRow = async (pool = false): Promise<number | null> => {
  const count = await questionsToAnswer(pool);
  return (pool && count > 0) || (await anyPaid()) ? count : null;
};

/** Answers one question: `{ answer }`. Whoever asked reads it under the line. A press that was refused gets the page as it is now, with why. */
export const answerMoneyQuestion: PressRun = async (access, fields, { params: { question = "" } }) => {
  const answer = typedIn(fields.answer, ANSWER_LONGEST);
  if (!answer || !only(fields, "answer")) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const done = await answerOnce(access.staff, question, answer, access.pool);
  if (done === "missing") return empty(404);
  const now = await questionsRoom(access);
  return done === "done" ? Response.json(now) : Response.json({ says: w[done], now }, { status: 409 });
};
