import { systemClock, type Clock } from "../../lib/clock.ts";
import { prisma } from "../../lib/server/db.ts";
import type { Prisma } from "../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../lib/server/rate-limit.ts";
import { fingerprint, receipted, type Answer, type Player } from "../actions/actions.ts";
import type { HelpReportReason } from "../gethelp/gethelp.browser.ts";
import { recordAiCall, settle, type AiHold, type FreeAiCall } from "../record/record.ts";
import { A_DAY, firstName, type Chat, type Why } from "./kinds.ts";
import type { Outcome } from "./rules.ts";

type Tx = Prisma.TransactionClient;
const HOUR_MS = 3_600_000,
  DAY_MS = 24 * HOUR_MS;
/** How long one ask may take before another may start. Longer than any call waits. */
const ASKING_MS = 45_000;
/** How long a chat may wait for its helper before a person gets it: the person closed the page, or something broke. */
const LEFT_MS = 10 * 60_000;
export const KEPT_DAYS = 90;
/** How many of the newest messages the helper reads. */
const READS = 20;
const inOrder = [{ madeAt: "asc" as const }, { id: "asc" as const }];
const newest = [{ madeAt: "desc" as const }, { id: "desc" as const }];

const lockMember = (tx: Tx, userId: string) =>
  tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
/** The chat, held until the end. Null when it isn't theirs. */
async function held(tx: Tx, id: string, userId?: string) {
  await tx.$queryRaw`SELECT id FROM "RukenChat" WHERE id = ${id} FOR UPDATE`;
  return tx.rukenChat.findFirst({ where: { id, ...(userId && { userId }) } });
}

/** The time of a new message. Never that of one before it or earlier, so a chat reads in the order it was written. */
const after = ({ lastAt }: { lastAt: Date }, at: Date) => (lastAt >= at ? new Date(lastAt.getTime() + 1) : at);

/** The reasons a person has to see first, the gravest first. One of these takes the place of a lesser one, and of any other. */
const GRAVE: readonly Why[] = ["danger", "young", "legal", "report"];
const gravity = (why: Why) => (GRAVE.includes(why) ? GRAVE.indexOf(why) : GRAVE.length);
const graver = (had: Why | null, why: Why) => (had && gravity(had) <= gravity(why) ? had : why);

/** What a chat has once a person has to answer it. One that waited already keeps its place. */
const toPerson = (why: Why, at: Date, chat: { why: Why | null; waitsAt: Date | null }) => ({
  state: "waiting" as const,
  why: graver(chat.why, why),
  waitsAt: chat.waitsAt ?? at,
  askingAt: null,
  doneAt: null,
  closedById: null,
});

const wordsLimit = (userId: string, clock: Clock) => () =>
  createRateLimiter(prisma(), clock).hit("api:ruken:say:" + userId, { max: A_DAY, windowMs: DAY_MS });
const pressLimit = (userId: string, clock: Clock) => () =>
  createRateLimiter(prisma(), clock).hit("api:ruken:press:" + userId, { max: 30, windowMs: HOUR_MS });

/**
 * Keeps what somebody wrote to Ruken: in the chat it names, or in the one they have open, or in a new one. `person` is why it must go to
 * a person, or null while the helper may answer.
 */
export async function say(
  { userId }: Player,
  id: string,
  words: string,
  chatId: string | null,
  person: Why | null,
  clock = systemClock,
): Promise<Answer> {
  const kind = "ruken-say";
  return receipted(
    { userId, id, kind, limit: wordsLimit(userId, clock), fingerprint: await fingerprint(kind, { words, chatId }) },
    async (tx, pressed) => {
      // Held first, so two new chats of one person can't start at once.
      await lockMember(tx, userId);
      const open = await tx.rukenChat.findFirst({
        where: { userId, ...(chatId ? { id: chatId } : { state: { not: "done" } }) },
        select: { id: true },
      });
      if (chatId && !open) return 404;
      const chat = open
        ? (await held(tx, open.id, userId))!
        : await tx.rukenChat.create({ data: { userId, madeAt: pressed, lastAt: new Date(pressed.getTime() - 1) } });
      if (chat.state === "done") return 409;
      const at = after(chat, pressed);
      await tx.rukenChatMessage.create({ data: { chatId: chat.id, writer: "member", words, madeAt: at } });
      const why = person ?? chat.why;
      // An ask that is still out was about the words before these, so it is over.
      await tx.rukenChat.update({
        where: { id: chat.id },
        data: { lastAt: at, askingAt: null, ...(why && toPerson(why, at, chat)) },
      });
      return { result: { threadId: chat.id, existing: false } };
    },
    clock,
  );
}

/** "That fixed it", or "I still need help", which brings a person. */
export async function press(
  { userId }: Player,
  id: string,
  chatId: string,
  what: "fixed" | "person",
  clock = systemClock,
): Promise<Answer> {
  const kind = "ruken-press";
  return receipted(
    { userId, id, kind, limit: pressLimit(userId, clock), fingerprint: await fingerprint(kind, { chatId, what }) },
    async (tx, at): Promise<404 | 409 | { result: { fixed: boolean } }> => {
      await lockMember(tx, userId);
      const chat = await held(tx, chatId, userId);
      if (!chat) return 404;
      const fixed = what === "fixed";
      if (fixed && chat.state !== "done")
        await tx.rukenChat.update({
          where: { id: chatId },
          data: { state: "done", doneAt: at, waitsAt: null, askingAt: null, lastAt: at },
        });
      if (!fixed && chat.state !== "waiting") {
        // Another chat of theirs is open by now, so this one stays over.
        if (chat.state === "done" && (await tx.rukenChat.count({ where: { userId, state: { not: "done" } } })))
          return 409;
        await tx.rukenChat.update({ where: { id: chatId }, data: { ...toPerson("asked", at, chat), lastAt: at } });
      }
      return { result: { fixed } };
    },
    clock,
  );
}

/** Keeps a report of one of our answers, and brings a person to it: another one than wrote it. */
export async function reportAnswer(
  { userId }: Player,
  id: string,
  messageId: string,
  reason: HelpReportReason,
  note: string | null,
  clock = systemClock,
): Promise<Answer> {
  const kind = "ruken-report";
  return receipted(
    {
      userId,
      id,
      kind,
      limit: pressLimit(userId, clock),
      fingerprint: await fingerprint(kind, { messageId, reason, note }),
    },
    async (tx, at) => {
      await lockMember(tx, userId);
      const message = await tx.rukenChatMessage.findFirst({
        where: { id: messageId, writer: { not: "member" }, chat: { userId } },
        select: { chatId: true },
      });
      if (!message) return 404;
      const chat = (await held(tx, message.chatId))!;
      await tx.rukenChatReport.upsert({
        where: { messageId },
        create: { messageId, reason, note, madeAt: at },
        update: { reason, note },
      });
      const { state, why, waitsAt, ...open } = toPerson("report", at, chat);
      // With another chat open this one can't open again, so it stays over and its report waits for a person.
      const stays =
        chat.state === "done" && (await tx.rukenChat.count({ where: { userId, state: { not: "done" } } })) > 0;
      await tx.rukenChat.update({
        where: { id: chat.id },
        data: { why, waitsAt, ...(!stays && { state, ...open }), lastAt: at, takenById: null, takenAt: null },
      });
      return { result: { reported: true } };
    },
    clock,
  );
}

/** One chat as its person reads it, or the one they have open without an id. `titleOf` names the page an answer is from, or null for one that is gone. */
export async function chatFor(
  userId: string,
  id: string | null,
  titleOf: (page: string) => string | null,
): Promise<Chat | null> {
  const row = await prisma().rukenChat.findFirst({
    where: { userId, ...(id ? { id } : { state: { not: "done" } }) },
    select: {
      id: true,
      state: true,
      why: true,
      closedById: true,
      user: { select: { countryCode: true } },
      takenBy: { select: { name: true, status: true } },
      messages: {
        orderBy: inOrder,
        select: {
          id: true,
          writer: true,
          words: true,
          page: true,
          madeAt: true,
          by: { select: { name: true, status: true } },
          report: { select: { messageId: true } },
        },
      },
    },
  });
  if (!row) return null;
  const nameOf = (one: { name: string; status: string } | null) =>
    one?.status === "active" ? firstName(one.name) || null : null;
  return {
    id: row.id,
    state: row.state,
    asks: row.state === "helper" && row.messages.at(-1)?.writer === "member",
    has: nameOf(row.takenBy),
    danger: row.why === "danger",
    country: row.user.countryCode,
    closed: row.state === "done" && row.closedById !== null,
    messages: row.messages.map(({ id, writer, words, page, madeAt, by, report }) => {
      const title = page && titleOf(page);
      return {
        id,
        from: writer,
        words,
        at: madeAt.toISOString(),
        name: nameOf(by),
        page: page && title ? { href: page, title } : null,
        reported: !!report,
      };
    }),
  };
}

export interface Asking {
  id: string;
  at: Date;
  last: string;
  said: { from: "member" | "ruken"; words: string }[];
}
/** Takes the turn to ask the helper about a chat's newest message. `busy` while another ask is out, and null when there is nothing to answer. */
export const startAsking = (userId: string, id: string, at: Date): Promise<Asking | "busy" | null> =>
  prisma().$transaction(async tx => {
    const chat = await held(tx, id, userId);
    if (chat?.state !== "helper") return null;
    const messages = (
        await tx.rukenChatMessage.findMany({
          where: { chatId: id },
          orderBy: newest,
          take: READS,
          select: { id: true, writer: true, words: true },
        })
      ).reverse(),
      last = messages.at(-1);
    if (last?.writer !== "member") return null;
    if (chat.askingAt && at.getTime() - chat.askingAt.getTime() < ASKING_MS) return "busy";
    await tx.rukenChat.update({ where: { id }, data: { askingAt: at } });
    return {
      id,
      at,
      last: last.id,
      said: messages.map(({ writer, words }) => ({ from: writer === "member" ? "member" : "ruken", words })),
    };
  });

/** What a person has to know of the AI's call. Never what anybody wrote. */
type Call = { adapter: string; answer: string; hold: AiHold | null; costMicros: number };
/** After this many "I don't know"s a person takes over. */
const MOST_UNSURE = 2;
/**
 * Keeps what the helper came to. Its call counts whatever happened to the chat meanwhile. The answer counts only when nothing did: no
 * new message, and nobody else took over. `outcome` is why no answer came, or the answer. `unknown` is what it says when it doesn't know.
 */
export const endAsking = (asking: Asking, outcome: Outcome | Why, unknown: string, call: Call | null, ended: Date) =>
  prisma().$transaction(async tx => {
    const chat = await held(tx, asking.id);
    if (call) {
      const row: FreeAiCall = {
        at: ended,
        port: "writer",
        adapter: call.adapter,
        purpose: "help",
        subjectKind: "help_chat",
        subjectId: asking.id,
        answer: call.answer,
      };
      if (call.hold) await settle(tx, call.hold, { ...row, costMicros: call.costMicros });
      else await recordAiCall(tx, row);
    }
    if (chat?.state !== "helper" || chat.askingAt?.getTime() !== asking.at.getTime()) return;
    const at = after(chat, ended);
    if (typeof outcome === "string") {
      await tx.rukenChat.update({ where: { id: chat.id }, data: toPerson(outcome, at, chat) });
      return;
    }
    const { words, page, person, gist, draft } = outcome,
      unsure = chat.unsure + Number(!words && !person),
      why = person ?? (unsure >= MOST_UNSURE ? "unsure" : null);
    const answer = words ?? (why ? null : unknown);
    if (answer)
      await tx.rukenChatMessage.create({
        data: { chatId: chat.id, writer: "helper", words: answer, page, madeAt: at },
      });
    await tx.rukenChat.update({
      where: { id: chat.id },
      data: { unsure, gist, draft, askingAt: null, lastAt: at, ...(why && toPerson(why, at, chat)) },
    });
  });

/** Deletes the chats that are 90 days old, and gives a person those whose helper never answered. Answers how many of each. */
export async function sweepChats(clock = systemClock) {
  const at = new Date(clock.epochMs()),
    db = prisma();
  const { count: gone } = await db.rukenChat.deleteMany({
    where: { lastAt: { lt: new Date(at.getTime() - KEPT_DAYS * DAY_MS) } },
  });
  const handed =
    await db.$executeRaw`UPDATE "RukenChat" c SET state = 'waiting', why = 'down', "waitsAt" = ${at}, "askingAt" = NULL
    WHERE c.state = 'helper' AND c."lastAt" < ${new Date(at.getTime() - LEFT_MS)}
      AND (SELECT m.writer FROM "RukenChatMessage" m WHERE m."chatId" = c.id ORDER BY m."madeAt" DESC, m.id DESC LIMIT 1) = 'member'`;
  return { gone, handed };
}

/** What a maker's own games are now, for the helper. */
export const gamesFor = async (userId: string) =>
  (
    await prisma().game.findMany({
      where: { makerUserId: userId, state: { not: "thrown_away" } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { name: true, state: true, releasedAt: true },
    })
  ).map(({ name, state, releasedAt }) => ({
    name,
    state,
    ...(releasedAt && { outOn: releasedAt.toISOString().slice(0, 10) }),
  }));

// What staff read and do. Each write runs in the staff press's own transaction, which holds the presser and writes the line.

/** Whoever took it is at work, or nobody has it. */
const nobody = (team: readonly string[]) => ({ OR: [{ takenById: null }, { takenById: { notIn: [...team] } }] });
const CARD = {
  id: true,
  userId: true,
  state: true,
  why: true,
  gist: true,
  draft: true,
  waitsAt: true,
  takenAt: true,
  lastAt: true,
  doneAt: true,
  takenById: true,
  closedById: true,
  user: { select: { name: true, status: true } },
  takenBy: { select: { name: true } },
  closedBy: { select: { name: true } },
  messages: {
    orderBy: inOrder,
    select: {
      id: true,
      writer: true,
      words: true,
      page: true,
      madeAt: true,
      byId: true,
      by: { select: { name: true } },
      report: { select: { reason: true, note: true } },
    },
  },
} satisfies Prisma.RukenChatSelect;
export type StaffChatRow = Prisma.RukenChatGetPayload<{ select: typeof CARD }>;

/** One that waits for a person: they wrote, or they reported an answer, also in a chat that is over. */
const WAITS = { waitsAt: { not: null } };
/** What each list of the Help room holds. `team` is everyone at work who may answer. */
const lists = (userId: string, team: readonly string[]) => ({
  nobody: { ...WAITS, ...nobody(team) },
  mine: { takenById: userId, OR: [WAITS, { state: "answered" as const }] },
  // A chat that only the helper answered was never a person's.
  answered: { why: { not: null }, waitsAt: null },
});
export type ChatList = keyof ReturnType<typeof lists>;
/** The most chats a list shows. */
const SHOWS = 50;
export async function chatsFor(list: ChatList, userId: string, team: readonly string[]): Promise<StaffChatRow[]> {
  const rows = await prisma().rukenChat.findMany({
    where: lists(userId, team)[list],
    select: CARD,
    take: SHOWS,
    orderBy:
      list === "answered"
        ? [{ lastAt: "desc" }, { id: "desc" }]
        : [{ waitsAt: { sort: "asc", nulls: "last" } }, { id: "asc" }],
  });
  return rows;
}
export async function chatCounts(userId: string, team: readonly string[]) {
  const { nobody, mine } = lists(userId, team);
  const [none, own, oldest] = await Promise.all([
    prisma().rukenChat.count({ where: nobody }),
    prisma().rukenChat.count({ where: mine }),
    prisma().rukenChat.findFirst({
      where: { ...WAITS, OR: [nobody, { takenById: userId }] },
      orderBy: { waitsAt: "asc" },
      select: { waitsAt: true },
    }),
  ]);
  return {
    nobody: none,
    mine: own,
    waiting: await prisma().rukenChat.count({ where: { ...WAITS, OR: [nobody, { takenById: userId }] } }),
    since: oldest?.waitsAt ?? null,
  };
}
export const chatForStaff = (id: string): Promise<StaffChatRow | null> =>
  prisma().rukenChat.findUnique({ where: { id }, select: CARD });

/** Whose case a chat is, so none of them decides it while somebody else can: whoever asked, and whoever at Ruken wrote an answer that was reported. */
export const whoseChat = (userId: string, messages: { byId: string | null; report: unknown }[]) => ({
  writer: userId,
  reporters: messages.flatMap(({ byId, report }) => (report && byId ? [byId] : [])),
});
/** Whose chat it is, before anything is held. */
export const chatOwner = async (tx: Tx, id: string) =>
  (await tx.rukenChat.findUnique({ where: { id }, select: { userId: true } }))?.userId;
/** The chat a staff press is about, held. */
export const holdChat = (tx: Tx, id: string) => held(tx, id);
export type HeldChat = NonNullable<Awaited<ReturnType<typeof held>>>;
export const giveChat = (tx: Tx, id: string, takenById: string, at: Date) =>
  tx.rukenChat.update({ where: { id }, data: { takenById, takenAt: at } });
/** Keeps a person's answer, and answers its message's id. */
export async function answerChat(tx: Tx, chat: HeldChat, words: string, byId: string, pressed: Date): Promise<string> {
  const at = after(chat, pressed);
  const { id } = await tx.rukenChatMessage.create({
    data: { chatId: chat.id, writer: "person", byId, words, madeAt: at },
    select: { id: true },
  });
  await tx.rukenChat.update({
    where: { id: chat.id },
    data: {
      state: "answered",
      waitsAt: null,
      lastAt: at,
      draft: null,
      ...(chat.takenById !== byId && { takenById: byId, takenAt: at }),
    },
  });
  return id;
}
/** Closes one. One that was over, with a report in it, stays over as it ended. */
export const closeChat = (tx: Tx, chat: HeldChat, closedById: string, at: Date) =>
  tx.rukenChat.update({
    where: { id: chat.id },
    data: chat.state === "done" ? { waitsAt: null } : { state: "done", doneAt: at, waitsAt: null, closedById },
  });
/** Opens one again for whoever pressed. Not when its person has another one open: with the helper, or one a person has. */
export async function openChat(
  tx: Tx,
  chat: HeldChat,
  userId: string,
  at: Date,
): Promise<"opened" | "busy" | "with_helper"> {
  const other = await tx.rukenChat.findFirst({
    where: { userId: chat.userId, state: { not: "done" } },
    select: { state: true },
  });
  if (other) return other.state === "helper" ? "with_helper" : "busy";
  await tx.rukenChat.update({
    where: { id: chat.id },
    data: { ...toPerson("asked", at, chat), takenById: userId, takenAt: at },
  });
  return "opened";
}
