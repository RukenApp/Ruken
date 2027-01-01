// What someone who can't open their account can still take with them: their own details and what they made, and nothing about anyone else.
import { type AccountDatabase, waysIn } from "./rows.ts";
import { signsInWith } from "../email.ts";

const game = { select: { name: true, slug: true } };
/** Which game it was about. Its title can be somebody else's words, and staff may have hidden them. */
const talk = { select: { game } };
const page = { select: { handle: true } };
/** Someone else, by their address on Ruken. */
const person = { select: { makerPage: page } };

/** Everything the download holds, as Ruken keeps it. What is left out, and why, is in tests/features/accounts/details.test.ts. */
export async function detailsOf(db: AccountDatabase, id: string) {
  const { phoneNumber, email, emailVerified, adultOn, ...kept } = await db.user.findUniqueOrThrow({
    where: { id },
    select: {
      name: true,
      ...waysIn,
      paperEmail: true,
      waitingSince: true,
      termsVersion: true,
      termsAgreedAt: true,
      adultOn: true,
      countryCode: true,
      regionCode: true,
      language: true,
      createdAt: true,
      feedPersonal: true,
      sessions: {
        select: {
          createdAt: true,
          updatedAt: true,
          ipAddress: true,
          userAgent: true,
          using: { select: { user: person } },
        },
      },
      computerKeys: { select: { name: true, createdAt: true, lastUsedAt: true } },
      helperKeys: { select: { name: true, createdAt: true, lastUsedAt: true } },
      premiumMembership: { select: { state: true, isBetaFree: true, createdAt: true } },
      makerPage: {
        select: {
          handle: true,
          name: true,
          oneLine: true,
          themeId: true,
          extra: { select: { sections: true } },
          links: { select: { title: true, url: true } },
        },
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
      talkReplies: { select: { words: true, madeAt: true, talk } },
      helpMessages: { select: { words: true, madeAt: true, thread: { select: { game } } } },
      reviewVotes: { select: { helpful: true, votedAt: true, review: { select: { game } } } },
      talkLikes: { select: { likedAt: true, talk, reply: { select: { talk } } } },
      sentTalks: { select: { sentAt: true, talk, to: person } },
      receivedTalks: { select: { sentAt: true, talk, from: person } },
      textChoices: { select: { kind: true, yes: true, at: true } },
      playerNotices: { select: { playtest: true, wishlist: true, follow: true, changedAt: true } },
      makerNotices: {
        select: {
          ...{
            help: true,
            reports: true,
            checks: true,
            oks: true,
            playtesters: true,
            reviews: true,
            sales: true,
            team: true,
            talks: true,
          },
          changedAt: true,
        },
      },
      appeals: { select: { words: true, askedAt: true, decision: true, decidedAt: true } },
      studios: { select: { role: true, joinedAt: true, studio: { select: { user: person } } } },
      extraPurchases: { select: { priceCents: true, boughtAt: true, game, extra: { select: { name: true } } } },
      playerStats: { select: { best: true, at: true, signal: { select: { code: true, game } } } },
      membershipPayments: { select: { plan: true, paidAt: true } },
      membershipCharges: { select: { cents: true, paidAt: true } },
      games: {
        select: { name: true, slug: true, oneLine: true, about: true, state: true, createdAt: true, mineAt: true },
      },
      gameChanges: { select: { what: true, subject: true, at: true, game } },
      studioActs: {
        select: { what: true, on: true, at: true, game, maker: person, studio: { select: { user: person } } },
        orderBy: { id: "asc" },
      },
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
