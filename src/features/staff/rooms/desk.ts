import { systemClock } from "../../../lib/clock.ts";
import { empty } from "../../actions/actions.ts";
import { blot } from "../../record/record.ts";
import { askOf, write } from "../ai/writer.ts";
import { shutRoom } from "../ask-rooms.ts";
import { may, roomsOf, type Power } from "../jobs.ts";
import { askLimit, callsOf, countOf, heldWaiting, keepQuestion, reportsWaiting, stillHere, team, type Count } from "../repository.ts";
import { resting, spotsLeft } from "./ai.ts";
import { looksWaiting } from "./appeals.ts";
import { banAsks, refundAsks } from "./asks.ts";
import { QUESTION_LONGEST, type AskAnswer, type DeskRow, type DeskView } from "./desk.browser.ts";
import { refusal } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const answers = <T extends { seat: string }>(asks: T[]) => asks.filter(({ seat }) => seat === "second" || seat === "alone");
/** Everyone on staff now that this person may change, which is never themselves. */
const mine = async ({ staff, userId }: Access) =>
  (await team()).filter(({ id, job, endedAt }) => !endedAt && may(staff.job, staff.ticks, "staff_room", { own: id === userId, job }));

/** What This morning counts, in the order it shows, each for someone with its power. */
const COUNTS: { id: DeskRow["id"]; power: Power; href: string; count: (access: Access, now: Date) => Promise<Omit<DeskRow, "id" | "href">> }[] = [
  { id: "asks", power: "ban_yes", href: "/staff/safety", count: async access => countOf(answers(await banAsks(access)).map(({ at }) => at)) },
  { id: "games", power: "to_check", href: "/staff/games", count: async ({ checks, userId }): Promise<Count> =>
    countOf((await checks.list(userId)).waiting.filter(({ decided }) => !decided).map(({ since }) => since)) },
  { id: "reports", power: "reports", href: "/staff/reports", count: reportsWaiting },
  { id: "held", power: "reports", href: "/staff/held", count: heldWaiting },
  { id: "appeals", power: "reports", href: "/staff/reports/look-again", count: async access => ({ n: await looksWaiting(access), since: null }) },
  { id: "lookOver", power: "staff_room", href: "/staff/people", count: async access => {
    const calls = await Promise.all((await mine(access)).filter(({ firstWeek }) => firstWeek).map(({ id }) => callsOf(id)));
    return countOf(calls.flat().filter(({ look }) => !look).map(({ line }) => line.at));
  } },
  { id: "lostPhones", power: "staff_room", href: "/staff/people", count: async access => ({ n: (await mine(access)).filter(({ asked }) => asked).length, since: null }) },
  { id: "ai", power: "spot_checks", href: "/staff/ai", count: async (_access, now) => ({ ...await spotsLeft(now), since: null }) },
];

/** Everyone on staff has a Desk. Money has no Safety room, and Read only with the Money tick can't open an account either. */
export async function deskRoom(access: Access): Promise<DeskView> {
  const { staff } = access, now = new Date(systemClock.epochMs());
  const rows = await Promise.all(COUNTS.filter(({ power }) => may(staff.job, staff.ticks, power))
    .map(async ({ id, href, count }): Promise<DeskRow> => ({ id, href, ...await count(access, now) })));
  return { now: now.getTime(), rows: rows.filter(({ n }) => n), asks: answers(await refundAsks(access)), rest: await resting(access, now, "writer"), solo: staff.solo };
}

/**
 * One question to the staff AI. Whether it is about a room this person can't open is settled first, by its words, so a
 * question like that is never sent. Every question is kept with its line, answered or not.
 */
export const askOurAi: PressRun = async (access, { question: typed, ...rest }) => {
  const { staff, userId, ai } = access, asked = typeof typed === "string" && !typed.includes("\0") ? typed.trim() : "";
  if (!asked || asked.length > QUESTION_LONGEST || Object.keys(rest).length) return empty(400);
  const limited = refusal(await askLimit(userId));
  if (limited) return limited;
  if (!await stillHere(staff)) return empty(404);
  // A phone number, an email or a birth date somebody typed never leaves Ruken.
  const at = new Date(systemClock.epochMs()), question = blot(asked, at), open = roomsOf(staff.job, staff.ticks), room = shutRoom(question, open);
  const rests = room ? null : await resting(access, at, "writer");
  const written = room || rests ? null : await write(ai.writer, await askOf("ask", question, open));
  const said = written && "words" in written ? written : null;
  const answer: AskAnswer = room ? { state: "no-role", room } : rests ? { state: rests } : said ? { state: "answered", words: said.words, looked: said.looked }
    : { state: written && "cannot" in written && written.cannot !== "unsure" ? written.cannot : "none" };
  const kept = await keepQuestion(staff, { at, adapter: written ? ai.writer.name : "none", question, answer: said?.words, costMicros: said?.costMicros ?? 0 });
  return kept ? Response.json(answer) : empty(404);
};
