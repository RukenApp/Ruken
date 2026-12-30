import { systemClock } from "../../../lib/clock.ts";
import { pickHelpDeskWords } from "../../../lib/words/helpdesk/index.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { empty, ownOf } from "../../actions/actions.ts";
import {
  chatCounts,
  chatForStaff,
  chatsFor,
  firstName,
  savedAnswers,
  whoseChat,
  WORDS_MOST,
  type StaffChatRow,
} from "../../helpchat/helpchat.ts";
import { moneyOn } from "../../money/money.ts";
import { textAnswer } from "../../texts/texts.ts";
import { may } from "../jobs.ts";
import { aloneWith, atWork, moneyPeople, pressChat, takeStanding, type ChatPress } from "../repository.ts";
import type { ChatListName, ChatRow, ChatsView, StaffChatView } from "./chats.browser.ts";
import { accountAddress } from "./find.browser.ts";
import { GameError } from "../../games/games.ts";
import { refusal } from "./record.ts";
import { only, typedIn } from "./fields.ts";
import type { Access, PressRun } from "./shell.ts";

const w = pickHelpDeskWords("en"),
  LISTS = ["nobody", "mine", "answered"] as const satisfies ChatListName[];
/** How much of what they wrote a row shows. */
const START = 120;

function rowOf(row: StaffChatRow, userId: string, team: readonly string[]): ChatRow {
  const { id, user, why, gist, waitsAt, takenById, takenBy, state, messages, lastAt, closedById } = row,
    first = messages.find(({ writer }) => writer === "member")?.words ?? "";
  return {
    id,
    name: user.status === "active" ? user.name : null,
    why: why!,
    says: gist ?? ([...first].length > START ? [...first].slice(0, START).join("") + "…" : first),
    since: waitsAt?.toISOString() ?? null,
    at: lastAt.toISOString(),
    taker:
      takenById === userId
        ? "you"
        : takenById && takenBy && team.includes(takenById)
          ? { name: firstName(takenBy.name) }
          : null,
    // One that is over with a report in it waits like any other.
    state:
      state === "done" && !waitsAt
        ? closedById
          ? "closed"
          : "fixed"
        : state === "answered"
          ? "answered"
          : messages.some(({ writer }) => writer === "person")
            ? "back"
            : "waiting",
  };
}

export const chatsRoom = async ({ userId }: Access, show: string | null): Promise<ChatsView> => {
  const list = LISTS.find(one => one === show) ?? "nobody",
    team = (await atWork())("chats");
  const [rows, counts] = await Promise.all([chatsFor(list, userId, team), chatCounts(userId, team)]);
  return {
    now: systemClock.epochMs(),
    list,
    counts: { nobody: counts.nobody, mine: counts.mine },
    rows: rows.map(row => rowOf(row, userId, team)),
  };
};

export const chatRoom = async (access: Access, id: string, root: Pick<AppRoot, "auth">): Promise<StaffChatView> => {
  const { staff, userId } = access,
    row = await chatForStaff(id);
  // Only what a person has to answer is read here. What the helper answered by itself stays between it and them.
  if (!row || row.why === null || row.state === "helper") throw new GameError("", 404);
  const team = (await atWork())("chats"),
    { name, why, since, at, taker, state } = rowOf(row, userId, team);
  const whose = whoseChat(row.userId, row.messages),
    mineOf = ownOf(whose, [userId]);
  const own = mineOf && !(await aloneWith(["chats"], whose)) ? (mineOf === "yours" ? "yours" : "answer") : null;
  const [mine, nobody, money] = await Promise.all([
    chatsFor("mine", userId, team),
    chatsFor("nobody", userId, team),
    moneyPeople(),
  ]);
  return {
    id,
    name,
    why,
    since,
    at,
    taker,
    state,
    now: systemClock.epochMs(),
    own,
    gist: row.gist,
    draft: row.draft,
    most: WORDS_MOST,
    account: name !== null && may(staff.job, staff.ticks, "look_up") ? (accountAddress(row.userId) ?? null) : null,
    messages: row.messages.map(({ id, writer, words, madeAt, by, report }) => ({
      id,
      from: writer,
      words,
      at: madeAt.toISOString(),
      name: writer === "member" ? name : by && firstName(by.name),
      reported: report,
    })),
    money: money
      .filter(({ id }) => id !== userId && !ownOf(whose, [id]) && id !== row.takenById)
      .map(({ id, name }) => ({ id, name: firstName(name) })),
    saved: savedAnswers(moneyOn(root)),
    next: [...mine.filter(({ state }) => state === "waiting"), ...nobody].find(other => other.id !== id)?.id ?? null,
  };
};

function readPress(fields: Record<string, unknown>): { press: ChatPress; seen: string } | null {
  const { do: what, seen } = fields;
  if (typeof seen !== "string") return null;
  if ((what === "take" || what === "close" || what === "open") && only(fields, "do", "seen"))
    return { press: { do: what }, seen };
  if (what === "hand" && typeof fields.to === "string" && only(fields, "do", "seen", "to"))
    return { press: { do: what, to: fields.to }, seen };
  const words = what === "answer" && only(fields, "do", "seen", "words") ? typedIn(fields.words, WORDS_MOST) : null;
  return words ? { press: { do: "answer", words }, seen } : null;
}

/** One press on a chat: take it, answer it, hand it to Money, close it or open it again. Answers with the chat as it is now, and why nothing changed when it didn't. */
export const pressHelpChat: PressRun = async (access, fields, { locals, params: { chat = "" } }) => {
  const asked = readPress(fields);
  if (!asked) return empty(400);
  const no = refusal(await takeStanding(access.userId));
  if (no) return no;
  const done = await pressChat(access.staff, chat, asked.press, asked.seen);
  if (done === "missing") return empty(404);
  // Their answer is kept whether or not the text goes.
  if (typeof done === "object" && done.answer)
    await textAnswer(locals.root, done.userId, done.answer).catch(cause =>
      console.error("help chat: the text about an answer failed", cause instanceof Error ? cause.name : ""),
    );
  const now = await chatRoom(access, chat, locals.root);
  return typeof done === "object"
    ? Response.json(now)
    : Response.json(
        {
          says: {
            own: w.own[now.own ?? "yours"],
            fresh: w.fresh,
            changed: w.changedNow,
            busy: w.busy,
            with_helper: w.withHelper,
          }[done],
          now,
        },
        { status: 409 },
      );
};
