import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";

/** What "Download my details" leaves out, under the reason why. Anything new on an account goes in the download, or here. */
const LEFT_OUT: Record<string, string> = {
  "tells of somebody else, or of how staff look at people":
    "limitsReceived followers gameReports pageReportsMade pageReportsReceived reviewReports talkReports helpReports reportOutcomes creatorReports " +
    "strikes holds pageTakedowns mediaChecks moderationNotices aiLooks aiFlags studioActsOn studioInvites studioAsks feedTastesOfMe",
  "is what somebody did as staff":
    "staffAssignments staffMember staffTicks staffCodeApp staffSessions staffAway staffPractice gameReviews hiddenPlayerReviews hiddenReviewAnswers " +
    "hiddenTalks hiddenTalkReplies hiddenHelpMessages rukenChatsTaken rukenChatsClosed rukenChatAnswers",
  "only keeps Ruken running, or is worked out from what is in the download":
    "phoneNumberVerified phoneConfirmedAt image status ageVerifiedAt ageCheckTier ageCheckAttempts feedResetAt accounts deletionRequests textsSent " +
    "textStops computerSignIns helperSignIns helperSignFor helpersFor playPasses commandReceipts yourTurnRemovals goodPicksAsked inboxState " +
    "wishlistMail githubSend githubSendsSet helpThreads studio",
  "counts plays or money, and money isn't open on ruken.io yet. Look again before it opens":
    "extraPurchasesAsMaker " +
    "journalLines feePostings poolShares statements playersBrought poolAsks poolAnswers poolVersions countedAsPlayer countedAsCreator countedAsStudio " +
    "creatorLines studioCreatorLines creatorStatements creatorHolds creatorQuestions moneyIn studioLines shareAsks shareParts splitVersions splitShares " +
    "statementQuestions payoutWays payoutPerson payouts moneyHolds moneyHoldParts moneyHoldAccounts moneyLeaving",
  "isn't open on ruken.io yet":
    "rukenChats creatorPosts creatorMarks creatorNotices creatorChannels channelAsks streamsStopped",
  "is a studio team's own work, which names the others on it": "gameEdits ownerAsks ownerAnswers gameChangeOks",
  "is a step of paying, or a count on the way to something in the download":
    "billingCustomer checkoutIntents broughtCheckouts extraCheckouts membershipRefunds membershipStarts broughtMembershipStarts playerEvents playDays",
  "comes from another part of Ruken, in the route": "friendSettings",
  "is an id": "id updatedAt",
};

it("puts everything an account has in the download, or says why not", () => {
  const model = /^model User \{(.*?)^\}/ms.exec(readFileSync("prisma/schema/accounts.prisma", "utf8"))![1]!;
  const fields = [...model.matchAll(/^ {2}(\w+)/gm)].map(([, name]) => name!);
  const source = readFileSync("src/features/accounts/store/details.ts", "utf8");
  // Its own lines only: a name inside a select of something else doesn't count.
  const taken = [...source.matchAll(/^ {6}(\w+): /gm)].map(([, name]) => name!);
  const kept = [...taken, "phoneNumber", "email", "emailVerified"],
    left = Object.values(LEFT_OUT).flatMap(names => names.split(" "));
  expect([...kept, ...left].toSorted()).toEqual(fields.toSorted());
});
