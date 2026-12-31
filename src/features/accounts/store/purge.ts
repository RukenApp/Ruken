// The end of the wait: everything of the account goes in one transaction.
import { lockPostsOf, recountPostsOf } from "./deletion.ts";
import { copiesOf, removedGames, settleEditions, stopSelling, takeGamesOff } from "./games.ts";
import { dropHelperKeys } from "./helpers.ts";
import { forgetCodes } from "./joining.ts";
import type { AccountDatabase, AccountTx } from "./rows.ts";
import { leaveStudios, unsignAll } from "./studios.ts";

/** Someone's money moved after the purge first asked about it. */
class MoneyMoved extends Error {}
/** Undoes a purge: something they wrote could be harm to a child, and the Owner has no case about it yet. */
class HarmWaits extends Error {}

/**
 * Finishes one deletion. Answers false when another run claimed it first, or if `closeMoney` says they have to wait for money after all, and "waits" on
 * `HarmWaits`: the hourly job opens that case, and the next run goes on. Neither keeps anything. Someone who waits for both answers false.
 * `cleared` is the removed games `leaveGames` answered, whose files are gone. It throws, and keeps nothing, if another game is off Ruken by
 * now, or more copies of files have landed than the `copies` there were then.
 */
export function finishDeletion(
  prisma: AccountDatabase,
  id: string,
  userId: string,
  now: Date,
  secret: string,
  cleared: readonly string[],
  closeMoney: (tx: AccountTx, userId: string) => Promise<boolean>,
  copies?: number,
): Promise<boolean | "waits"> {
  const removed = removedGames(userId);
  return prisma
    .$transaction(
      async tx => {
        const claimed = await tx.deletionRequest.updateMany({
          where: { id, userId, cancelledAt: null, purgedAt: null, purgeAfter: { lte: now } },
          data: { purgedAt: now },
        });
        if (claimed.count === 0) return false;
        // A ban locks the account and then ends its sessions, which this ends too. So the account comes first here as well.
        // It has to stay FOR NO KEY UPDATE. An ask for shares holds the ledger, and a last yes holds the ask, while each adds a row that names
        // this person. FOR UPDATE would make that row wait for this purge, while the purge waits for the ledger or the ask: a deadlock.
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
        // Whoever posts money holds the ledger and then names people and games. So its lock comes before every other here but the account's.
        // This also has to come before the account's email and phone change. They are unique, so changing them locks the row as FOR UPDATE does.
        if (!(await closeMoney(tx, userId))) throw new MoneyMoved();
        await leaveStudios(tx, userId, now);
        // Every change to a page's pictures and links locks the page before its checks. Keep that order here.
        await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;

        const { email, phoneNumber } = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { email: true, phoneNumber: true },
        });
        const posts = await lockPostsOf(tx, userId);
        // Staff decide about a game with its row locked, and then answer its maker's ask and take its held clips. Keep that order here.
        // The last write below changes the account's unique columns, which waits for every row being added that names the person. So
        // whoever adds a row that names a game and its maker, as a sale does, locks the game first too.
        await tx.$queryRaw`SELECT id FROM "Game" WHERE "makerUserId" = ${userId} ORDER BY id FOR UPDATE`;
        // A studio that staff closed for good still has its team. Whoever changes its game holds the game and then their place on it.
        await tx.studioInvite.deleteMany({ where: { studioId: userId } });
        await tx.studioMember.deleteMany({ where: { studioId: userId } });
        await unsignAll(tx, userId);
        await tx.studio.deleteMany({ where: { userId } });
        // Staff can take a live game down after the games were marked, and then its files are still there. The next run deletes them.
        const off = await tx.game.findMany({ where: removed, select: { publicId: true } });
        if (off.some(({ publicId }) => !cleared.includes(publicId)))
          throw new Error("A game came off Ruken during its maker's purge");
        // A copy that was under way can land after the game's folder was emptied. The next run deletes it.
        if (copies !== undefined && (await copiesOf(tx, userId)) !== copies)
          throw new Error("New files came during their maker's purge");
        // What staff decided about the person, and their own time on staff. A hold names its strike, so it goes first.
        // BannedPhone, StaffRecord, AiCall, StaffNote, StaffAsk and StaffLookOver stay: they hold opaque ids at most, and
        // the ban and the record must outlive the account.
        await tx.moderationNotice.deleteMany({ where: { userId } });
        await tx.appeal.deleteMany({ where: { userId, subjectKind: { not: "fan_clip" } } });
        await tx.appeal.updateMany({ where: { userId, subjectKind: "fan_clip" }, data: { words: "" } });
        await tx.mediaCheck.deleteMany({ where: { ownerId: userId } });
        // Fan looks keep their answer for the case and expire in tidy(). An unhandled harm answer still stops deletion.
        await tx.$executeRaw`DELETE FROM "AiLook" WHERE "personId" = ${userId} AND kind <> 'fan_clip' AND ("scores" -> 'harm') IS NULL`;
        const harm = await tx.$queryRaw<
          { kind: string }[]
        >`SELECT kind FROM "AiLook" WHERE "personId" = ${userId} AND ("scores" -> 'harm') IS NOT NULL LIMIT 1`;
        if (harm.length) throw new HarmWaits();
        await tx.aiFlag.deleteMany({ where: { personId: userId } });
        await tx.pageTakedown.deleteMany({ where: { pageUserId: userId } });
        await tx.accountHold.deleteMany({ where: { userId } });
        await tx.accountStrike.deleteMany({ where: { userId } });
        await tx.staffPractice.deleteMany({ where: { userId } });
        await tx.staffAway.deleteMany({ where: { userId } });
        await tx.staffSession.deleteMany({ where: { userId } });
        await tx.staffCodeApp.deleteMany({ where: { userId } });
        await tx.staffTick.deleteMany({ where: { userId } });
        await tx.staffMember.deleteMany({ where: { userId } });
        await tx.helpReport.deleteMany({ where: { userId } });
        // Their chats with Ruken go with what we answered. What they answered others on staff stays, with no name.
        await tx.rukenChat.deleteMany({ where: { userId } });
        await tx.rukenChatMessage.updateMany({ where: { byId: userId }, data: { byId: null } });
        await tx.rukenChat.updateMany({ where: { takenById: userId }, data: { takenById: null, takenAt: null } });
        await tx.rukenChat.updateMany({ where: { closedById: userId }, data: { closedById: null } });
        await tx.helpMessage.deleteMany({ where: { userId } });
        // Purge keeps a user tombstone, so ON DELETE SET NULL won't run.
        await tx.helpMessage.updateMany({ where: { hiddenById: userId }, data: { hiddenById: null } });
        await tx.helpThread.deleteMany({ where: { userId } });
        await tx.talkSend.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        await tx.reportOutcome.deleteMany({ where: { userId } });
        await tx.inboxState.deleteMany({ where: { userId } });
        await tx.commandReceipt.deleteMany({ where: { userId } });
        await tx.gameFollow.deleteMany({ where: { userId } });
        await tx.yourTurnRemoval.deleteMany({ where: { userId } });
        await tx.reviewVote.deleteMany({ where: { userId } });
        await tx.reviewReport.deleteMany({ where: { userId } });
        await tx.talkLike.deleteMany({ where: { userId } });
        await tx.talkReport.deleteMany({ where: { userId } });
        // Answer reports reference the surviving review, so deleting its answer cannot cascade to them.
        await tx.reviewReport.deleteMany({ where: { onAnswer: true, review: { answer: { userId } } } });
        await tx.reviewAnswer.deleteMany({ where: { userId } });
        await tx.playerReview.deleteMany({ where: { userId } });
        await tx.talkReply.deleteMany({ where: { userId } });
        await tx.talk.deleteMany({ where: { userId } });
        await recountPostsOf(tx, posts);

        await tx.session.deleteMany({ where: { userId } });
        await tx.computerKey.deleteMany({ where: { userId } });
        await tx.computerSignIn.deleteMany({ where: { userId } });
        await dropHelperKeys(tx, userId);
        await tx.ageCheckAttempt.deleteMany({ where: { userId } });
        await tx.playerAchievement.deleteMany({ where: { userId } });
        await tx.playerStat.deleteMany({ where: { userId } });
        await tx.playerEvent.deleteMany({ where: { userId } });
        // The play stays for the money records. What brought them to it and what they played on goes.
        await tx.playCame.deleteMany({ where: { session: { userId } } });
        // A `paying` one stays, because its payment may still land, and a `paid` one is what its sale points at. Buying moves a
        // checkout on only while it holds the account, which this has held since the claim.
        await tx.extraCheckout.deleteMany({ where: { userId, state: { in: ["open", "closed"] } } });
        await tx.gamePicture.deleteMany({ where: { game: removed } });
        await tx.gameClip.deleteMany({ where: { game: removed } });
        await tx.account.deleteMany({ where: { userId } });
        // What GitHub said the person can reach is theirs; their repositories go with their installations.
        await tx.gitHubInstallation.deleteMany({ where: { userId } });
        // The games a person wanted are theirs. The launch email's row (`WishlistMail`) is left: it holds only the
        // tombstone's id and when a mail went, and is add-only, so the job still finds it and never mails twice.
        await tx.wishlist.deleteMany({ where: { userId } });
        // What the person told Ruken about games is theirs too.
        await tx.gameReport.deleteMany({ where: { userId } });
        // Drop the player's tastes and any preferences tied to their identity or removed games.
        await tx.feedTaste.deleteMany({
          where: { OR: [{ userId }, { makerUserId: userId }, { game: removed }] },
        });
        await tx.goodPickAsked.deleteMany({ where: { userId } });
        // A teen's asks for a parent's yes, and any yes, are theirs.
        await tx.parentAsk.deleteMany({ where: { teenUserId: userId } });
        // Other players' marks, tastes and playtests stay on live games.
        await tx.helpThread.deleteMany({ where: { game: removed } });
        await tx.gameMark.deleteMany({ where: { OR: [{ userId }, { game: removed }] } });
        // What a studio did about them. What they did as one lost their name when they left its team.
        await tx.studioAct.deleteMany({ where: { OR: [{ makerId: userId }, { game: removed }] } });
        // Both directions of limits and follows name the account.
        await tx.personLimit.deleteMany({ where: { OR: [{ userId }, { otherId: userId }] } });
        await tx.friendSettings.deleteMany({ where: { userId } });
        // Which texts they asked for, and where they said STOP. What we texted (`TextSent`) stays: it holds no number.
        await tx.textChoice.deleteMany({ where: { userId } });
        await tx.textStop.deleteMany({ where: { userId } });
        await tx.makerNotices.deleteMany({ where: { userId } });
        await tx.playerNotices.deleteMany({ where: { userId } });
        await tx.makerFollow.deleteMany({ where: { OR: [{ followerId: userId }, { makerId: userId }] } });
        // The games the person sent and was sent: every row names the account.
        await tx.gameSend.deleteMany({ where: { OR: [{ fromId: userId }, { toId: userId }] } });
        // Drop this account’s own playtests and links for removed games.
        await tx.playtester.deleteMany({ where: { OR: [{ userId }, { game: removed }] } });
        await tx.playtestLink.deleteMany({ where: { game: removed } });
        await tx.playtestOldLink.deleteMany({ where: { game: removed } });
        await tx.tryLink.deleteMany({ where: { game: removed } });
        // The person's page, and its links with it, so the address is free for someone else. It stays up for the 14
        // days of the wait, and goes only here.
        await tx.pageReport.deleteMany({ where: { OR: [{ userId }, { pageUserId: userId }] } });
        await tx.makerPage.deleteMany({ where: { userId } });
        // Buyers keep what they bought, and nothing new is sold with nobody to pay. This comes before the games change hands.
        const theirs = { game: { makerUserId: userId } };
        await tx.extraDraft.deleteMany({ where: theirs });
        await tx.achievementDraft.deleteMany({ where: theirs });
        await tx.languageDraft.deleteMany({ where: theirs });
        await stopSelling(tx, userId, now);
        await tx.gameSignal.updateMany({ where: theirs, data: { stopped: true } });
        await settleEditions(tx, userId, now);
        await takeGamesOff(tx, userId);
        await forgetCodes(tx, { userId, email, phoneNumber }, secret);
        await tx.user.update({
          where: { id: userId },
          data: {
            status: "deleted",
            // `.invalid` can never be a real address (RFC 2606), and the person's own address is free to sign up again.
            email: `deleted-${userId}@deleted.invalid`,
            name: "Deleted",
            emailVerified: false,
            // The number is free for someone else (or for the same person, signing up again).
            phoneNumber: null,
            phoneNumberVerified: false,
            phoneConfirmedAt: null,
            paperEmail: null,
            language: null,
            waitingSince: null,
            termsVersion: null,
            termsAgreedAt: null,
            image: null,
            adultOn: null,
            ageVerifiedAt: null,
            ageCheckTier: null,
            countryCode: null,
            regionCode: null,
            feedResetAt: null,
            feedPersonal: false,
          },
        });
        return true;
        // A month that goes final holds the ledger for a while.
      },
      { maxWait: 10_000, timeout: 60_000 },
    )
    .catch((error: unknown) => {
      if (error instanceof MoneyMoved) return false;
      if (error instanceof HarmWaits) return "waits" as const;
      throw error;
    });
}
