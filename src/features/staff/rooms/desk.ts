import { systemClock } from "../../../lib/clock.ts";
import { mostOf } from "../../../lib/server/ai-cost.ts";
import type { Written } from "../../../lib/server/ai-writer.ts";
import { empty } from "../../actions/actions.ts";
import { chatCounts } from "../../helpchat/helpchat.ts";
import { shutOut } from "../../looks/looks.ts";
import { blot, hidLately, looksOn, setAside, stoppedNow, type AiHold } from "../../record/record.ts";
import { askOf, write } from "../ai/writer.ts";
import { shutRoom } from "../ask-rooms.ts";
import { may, roomsOf, type Power, type Room } from "../jobs.ts";
import {
  askLimit,
  atWork,
  careWaiting,
  countOf,
  heldWaiting,
  keepQuestion,
  linesSince,
  MANY_LOOKS,
  notLookedOver,
  ownerAway,
  purgeWaits,
  reportsWaiting,
  stillHere,
  team,
  waitCount,
  type Count,
} from "../repository.ts";
import { resting, restAfter, spotsLeft } from "./ai.ts";
import { looksToAnswer } from "./appeals.ts";
import {
  banAsks,
  cashOutAsks,
  finalAsks,
  fixAsks,
  giveBackAsks,
  holdAsks,
  limitAsks,
  paydayAsks,
  refundAsks,
  saidAsks,
  switchAsks,
  wayAsks,
} from "./asks.ts";
import { QUESTION_LONGEST, type AskAnswer, type DeskRow, type DeskView } from "./desk.browser.ts";
import { looksLately, lostToOwner } from "./owner.ts";
import { refusal } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

export const answers = <T extends { seat: string }>(asks: T[]) =>
  asks.filter(({ seat }) => seat === "second" || seat === "alone");
/** Everyone on staff now that this person may change, which is never themselves. */
const mine = async ({ staff, userId }: Access) =>
  (await team()).filter(
    ({ id, job, endedAt }) => !endedAt && may(staff.job, staff.ticks, "staff_room", { own: id === userId, job }),
  );

/** What Waiting now counts, in the order it shows, each for someone with its power. */
const COUNTS: {
  id: DeskRow["id"];
  /** The room it is in, whose number in the room list has it. */ room: Room;
  power: Power;
  href: string;
  count: (access: Access, now: Date) => Promise<Omit<DeskRow, "id" | "href">>;
}[] = [
  { id: "care", room: "held", power: "reports", href: "/staff/held", count: careWaiting },
  {
    id: "owner",
    room: "owner",
    power: "owner",
    href: "/staff/owner",
    count: async access => ({
      n:
        (await limitAsks(access)).length +
        lostToOwner(await team()).length +
        (access.inviteOnly ? await waitCount(access.adultsOnly) : 0),
      since: null,
    }),
  },
  {
    id: "asks",
    room: "safety",
    power: "ban_yes",
    href: "/staff/safety",
    count: async access => countOf(answers(await banAsks(access)).map(({ at }) => at)),
  },
  {
    id: "games",
    room: "games",
    power: "to_check",
    href: "/staff/games",
    count: async ({ checks, userId }): Promise<Count> => {
      const games = (await checks.list(userId)).waiting.filter(({ decided }) => !decided);
      return countOf([...games, ...(await checks.listings(userId))].map(({ since }) => since));
    },
  },
  { id: "reports", room: "reports", power: "reports", href: "/staff/reports", count: reportsWaiting },
  { id: "held", room: "held", power: "reports", href: "/staff/held", count: heldWaiting },
  {
    id: "appeals",
    room: "reports",
    power: "reports",
    href: "/staff/reports/look-again",
    count: async access => ({ n: await looksToAnswer(access), since: null }),
  },
  {
    id: "chats",
    room: "help",
    power: "chats",
    href: "/staff/help",
    count: async ({ userId }) => {
      const { waiting, since } = await chatCounts(userId, (await atWork())("chats"));
      return { n: waiting, since: since?.toISOString() ?? null };
    },
  },
  {
    id: "lookOver",
    room: "people",
    power: "staff_room",
    href: "/staff/people",
    count: async access =>
      countOf(
        (await notLookedOver((await mine(access)).filter(({ firstWeek }) => firstWeek).map(({ id }) => id))).map(
          ({ at }) => at,
        ),
      ),
  },
  // One that only the Owner can reset is counted with their own things.
  {
    id: "lostPhones",
    room: "people",
    power: "staff_room",
    href: "/staff/people",
    count: async access => {
      const lost = (await mine(access)).filter(({ asked }) => asked),
        theirs = access.staff.job === "owner" ? lostToOwner(await team()).map(({ id }) => id) : [];
      return { n: lost.filter(({ id }) => !theirs.includes(id)).length, since: null };
    },
  },
  {
    id: "ai",
    room: "ai",
    power: "spot_checks",
    href: "/staff/ai",
    count: async (_access, now) => ({ ...(await spotsLeft(now)), since: null }),
  },
];

/** What waits for this person, by what it is. What has nothing waiting is left out. With `failed`, one that can't be counted is told there and left out too. */
export async function countsFor(
  access: Access,
  now: Date,
  failed?: (room: Room, cause: unknown) => void,
): Promise<{ room: Room; row: DeskRow }[]> {
  const { staff } = access;
  const rows = await Promise.all(
    COUNTS.filter(({ power }) => access.open(power) && may(staff.job, staff.ticks, power)).map(
      async ({ id, room, href, count }) => {
        const counted = await count(access, now).catch((cause: unknown) => {
          if (!failed) throw cause;
          failed(room, cause);
          return { n: 0, since: null };
        });
        return { room, row: { id, href, ...counted } };
      },
    ),
  );
  return rows.filter(({ row }) => row.n);
}

async function awayFor({ userId }: Access, now: Date): Promise<DeskView["away"]> {
  const away = await ownerAway(now);
  if (!away || away.from > now) return null;
  const who = userId === away.userId ? "own" : userId === away.cover?.id ? "cover" : "other";
  return who === "other" && !away.cover
    ? null
    : { who, owner: away.name, until: away.until.toISOString(), cover: away.cover?.name ?? null };
}

/** How long the Desk says that hiding stopped itself. Our AI and Set up go on saying it until the Owner turns that on again. */
const HIDING_MS = 7 * 86_400_000;
/** Whether hiding stopped itself lately. With new posts not checked at all, that says nothing. */
async function hidingStopped({ looker }: Pick<Access, "looker">, now: Date) {
  const { stoppedAt } = await hidLately(now);
  return !!stoppedAt && now.getTime() - stoppedAt.getTime() < HIDING_MS && (await looksOn(looker)).looks;
}

async function watchFor({ staff, looker }: Access, now: Date): Promise<DeskView["watch"]> {
  if (!may(staff.job, staff.ticks, "owner")) return null;
  const lines = await linesSince(["sign_in", "sign_in.locked", "ai.refused"], new Date(now.getTime() - 86_400_000)),
    people = new Map<string | null, { name: string | null; at: string[] }>();
  for (const { action, actorId, actorName, at } of lines)
    if (action === "sign_in") people.set(actorId, { name: actorName, at: [...(people.get(actorId)?.at ?? []), at] });
  const shut = await shutOut(looker, now);
  // While nothing checks new posts, the red line says it all, and leads to Our AI, which says what to press.
  const stopped = [
    ...(await stoppedNow()).filter(what => !shut || (what !== "words" && !what.startsWith("rest_"))),
    ...(!shut && lines.some(({ action }) => action === "ai.refused") ? ["refused" as const] : []),
    ...((await hidingStopped({ looker }, now)) ? ["hiding" as const] : []),
    ...((await purgeWaits(now)) ? ["purge" as const] : []),
  ];
  return {
    shut,
    stopped,
    signIns: [...people.values()],
    locked: lines
      .filter(({ action }) => action === "sign_in.locked")
      .map(({ actorName, at }) => ({ name: actorName, at })),
    looks: (await looksLately(now)).filter(({ n }) => n >= MANY_LOOKS),
  };
}

/** Why the Ask box waits. One that can't pay for even the shortest question waits too. */
async function askRests(access: Access, now: Date) {
  const {
    ai: { writer },
    staff,
  } = access;
  return resting(
    access,
    now,
    "writer",
    writer.name === "vendor" ? mostOf(writer, await askOf("ask", "", roomsOf(staff.job, staff.ticks))) : 0,
  );
}

/** Everyone on staff has a Desk. Money has no Safety room, and Read only with the Money tick can't open an account either. */
export async function deskRoom(access: Access): Promise<DeskView> {
  const { staff } = access,
    now = new Date(systemClock.epochMs());
  return {
    now: now.getTime(),
    rows: (await countsFor(access, now)).map(({ row }) => row),
    asks: answers([
      ...(await switchAsks(access)),
      ...(await refundAsks(access)),
      ...(await finalAsks(access)),
      ...(await giveBackAsks(access)),
      ...(await fixAsks(access)),
      ...(await paydayAsks(access)),
      ...(await holdAsks(access)),
      ...(await saidAsks(access)),
      ...(await cashOutAsks(access)),
      ...(await wayAsks(access)),
    ]),
    rest: await askRests(access, now),
    away: await awayFor(access, now),
    watch: await watchFor(access, now),
    solo: staff.solo,
  };
}

/**
 * One question to the staff AI. Whether it is about a room this person can't open is settled first, by its words, so a
 * question like that is never sent. Every question is kept with its line, answered or not.
 */
export const askOurAi: PressRun = async (access, { question: typed, ...rest }) => {
  const { staff, userId, ai } = access,
    asked = typeof typed === "string" && !typed.includes("\0") ? typed.trim() : "";
  if (!asked || asked.length > QUESTION_LONGEST || Object.keys(rest).length) return empty(400);
  const limited = refusal(await askLimit(userId));
  if (limited) return limited;
  if (!(await stillHere(staff))) return empty(404);
  // A phone number, an email or a birth date somebody typed never leaves Ruken.
  const at = new Date(systemClock.epochMs()),
    question = blot(asked, at),
    open = roomsOf(staff.job, staff.ticks),
    room = shutRoom(question, open);
  let rests = room ? null : await resting(access, at, "writer"),
    hold: AiHold | null = null,
    written: Written | null = null;
  if (!room && !rests) {
    const ask = await askOf("ask", question, open),
      held = await setAside({ lane: "staff", micros: mostOf(ai.writer, ask), at });
    if (typeof held === "string") rests = restAfter(held);
    else {
      hold = held;
      written = await write(ai.writer, ask);
    }
  }
  const said = written && "words" in written ? written : null;
  const answer: AskAnswer = room
    ? { state: "no-role", room }
    : rests
      ? { state: rests }
      : said
        ? { state: "answered", words: said.words, looked: said.looked }
        : { state: written && "cannot" in written && written.cannot !== "unsure" ? written.cannot : "none" };
  // With no answer nobody says what it cost, so it counts as all that was set aside.
  const kept = await keepQuestion(
    staff,
    { at, adapter: written ? ai.writer.name : "none", question, answer: said?.words },
    hold && { hold, costMicros: said?.costMicros ?? hold.micros },
  );
  return kept ? Response.json(answer) : empty(404);
};
