import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { answerChat, chatOwner, closeChat, giveChat, holdChat, openChat, whoseChat } from "../../helpchat/helpchat.ts";
import { ownOf } from "../../actions/actions.ts";
import { appendRecord } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import { aloneWith, atWork } from "./alone.ts";

/** Everyone at work whose job is Money, to hand a chat to. */
export const moneyPeople = async (db: Prisma.TransactionClient = prisma()) =>
  (
    await db.staffMember.findMany({
      where: { job: "money", endedAt: null, pausedAt: null, user: { status: "active" } },
      orderBy: { userId: "asc" },
      select: { userId: true, user: { select: { name: true } } },
    })
  ).map(({ userId, user }) => ({ id: userId, name: user.name }));

export type ChatPress =
  { do: "take" | "close" | "open" } | { do: "answer"; words: string } | { do: "hand"; to: string };
const ACTIONS = {
  take: "chat.take",
  answer: "chat.answer",
  hand: "chat.hand",
  close: "chat.close",
  open: "chat.open_again",
} as const;
/**
 * One press on a help chat, with its line in the record, which never has what anybody wrote. `seen` is the newest message the page showed:
 * a chat with more in it isn't answered or closed before someone reads that. Nobody handles their own, or one
 * with a reported answer of theirs in it, while somebody else can.
 */
export const pressChat = (
  staff: Presser,
  id: string,
  press: ChatPress,
  seen: string,
): Promise<
  "missing" | "own" | "fresh" | "changed" | "busy" | "with_helper" | { userId: string; answer: string | null }
> =>
  prisma().$transaction(async tx => {
    // Whoever asked is held first, as when they write, so a chat of theirs can't start while this one opens again.
    if (!(await stillOnStaff(tx, staff, await chatOwner(tx, id)))) return "missing";
    const chat = await holdChat(tx, id),
      at = new Date(systemClock.epochMs());
    // One that the helper still has, or that never needed a person, is nobody's here.
    if (!chat || chat.why === null || chat.state === "helper") return "missing";
    const whose = whoseChat(
      chat.userId,
      await tx.rukenChatMessage.findMany({
        where: { chatId: id, report: { isNot: null } },
        select: { byId: true, report: { select: { messageId: true } } },
      }),
    );
    const own = ownOf(whose, [staff.userId]) !== null;
    if (own && !(await aloneWith(["chats"], whose, tx))) return "own";
    const last = await tx.rukenChatMessage.findFirst({
      where: { chatId: id },
      orderBy: [{ madeAt: "desc" }, { id: "desc" }],
      select: { id: true },
    });
    if (last?.id !== seen) return "fresh";
    const over = chat.state === "done";
    if ((press.do === "open") !== (over && !chat.waitsAt)) return "changed";
    let answer: string | null = null;
    // One that is over opens for an answer too, which it can't beside another open one.
    if (press.do === "open" || (over && press.do === "answer")) {
      const opened = await openChat(tx, chat, staff.userId, at);
      if (opened !== "opened") return opened;
    }
    switch (press.do) {
      case "take":
        if (chat.takenById === staff.userId) return "changed";
        await giveChat(tx, id, staff.userId, at);
        break;
      case "hand":
        if (
          ownOf(whose, [press.to]) ||
          press.to === staff.userId ||
          press.to === chat.takenById ||
          !(await moneyPeople(tx)).some(one => one.id === press.to) ||
          !(await atWork(tx))("chats").includes(press.to)
        )
          return "changed";
        await giveChat(tx, id, press.to, at);
        break;
      case "answer":
        answer = await answerChat(tx, chat, press.words, staff.userId, at);
        break;
      case "close":
        await closeChat(tx, chat, staff.userId, at);
        break;
    }
    await appendRecord(tx, {
      actor: "person",
      actorId: staff.userId,
      job: staff.job,
      doneAlone: own,
      at,
      action: ACTIONS[press.do],
      room: "help",
      subjectKind: "account",
      subjectId: chat.userId,
    });
    return { userId: chat.userId, answer };
  });
