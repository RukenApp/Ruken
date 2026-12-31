// What someone who can't open their account can still take with them: their own details and what they made, and nothing about anyone else.
import { type AccountDatabase, waysIn } from "./rows.ts";
import { signsInWith } from "../email.ts";

const game = { select: { name: true, slug: true } };
const page = { select: { handle: true } };
/** Someone else, by their address on Ruken. */
const person = { select: { makerPage: page } };

/** Everything the download holds, as Ruken keeps it. Reports and staff notes aren't in it: they can tell of somebody else. */
export async function detailsOf(db: AccountDatabase, id: string) {
  const { phoneNumber, email, emailVerified, adultOn, ...kept } = await db.user.findUniqueOrThrow({
    where: { id },
    select: {
      name: true,
      ...waysIn,
      adultOn: true,
      countryCode: true,
      regionCode: true,
      language: true,
      createdAt: true,
      feedPersonal: true,
      sessions: { select: { createdAt: true, updatedAt: true, ipAddress: true, userAgent: true } },
      computerKeys: { select: { name: true, createdAt: true, lastUsedAt: true } },
      helperKeys: { select: { name: true, createdAt: true, lastUsedAt: true } },
      premiumMembership: { select: { state: true, isBetaFree: true, createdAt: true } },
      makerPage: {
        select: { handle: true, name: true, oneLine: true, links: { select: { title: true, url: true } } },
      },
      follows: { select: { followedAt: true, maker: person } },
      gameFollows: { select: { followedAt: true, game } },
      gameMarks: { select: { kind: true, madeAt: true, game } },
      feedTastes: { select: { direction: true, kind: true, value: true, createdAt: true } },
      parentAsks: { select: { askedAt: true, answeredAt: true, answer: true, revokedAt: true } },
      limitsGiven: { select: { kind: true, madeAt: true, other: person } },
      gamesSent: { select: { sentAt: true, game, to: person } },
      gamesReceived: { select: { sentAt: true, seenAt: true, game, from: person } },
      wishlist: { select: { addedAt: true, game } },
      playtests: { select: { state: true, via: true, askedAt: true, decidedAt: true, game } },
      playSessions: { select: { startedAt: true, game }, orderBy: { startedAt: "desc" } },
      playerAchievements: { select: { earnedAt: true, achievement: { select: { title: true, game } } } },
      playerReviews: { select: { stars: true, words: true, madeAt: true, changedAt: true, game } },
      reviewAnswers: { select: { words: true, madeAt: true } },
      talks: { select: { title: true, body: true, madeAt: true, game } },
      talkReplies: { select: { words: true, madeAt: true, talk: { select: { title: true } } } },
      helpMessages: { select: { words: true, madeAt: true, thread: { select: { game } } } },
      games: { select: { name: true, slug: true, oneLine: true, about: true, state: true, createdAt: true } },
      makerAgreements: { select: { version: true, acceptedAt: true } },
      githubInstallations: { select: { accountLogin: true, createdAt: true } },
    },
  });
  return {
    ...signsInWith({ phoneNumber, email, emailVerified }),
    turns18On: adultOn?.toISOString().slice(0, 10) ?? null,
    ...kept,
  };
}
