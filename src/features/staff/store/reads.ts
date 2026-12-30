import { prisma } from "../../../lib/server/db.ts";
import { whole } from "../../../lib/whole.ts";

// The one file the staff AI reads through (staff spec, section 6.4). It only reads, it names each field it takes, and none of
// them is a personal detail: tests/staff-rules.test.ts holds it to that. No picture is read here, only words.

/** One open case the AI can be asked about, named as the record names it. */
export interface OpenCase {
  purpose: "game" | "report" | "post";
  kind: "game" | "page" | "review" | "answer" | "talk" | "reply" | "message";
  id: string;
  /** An answer from before this is about something else: older words, or an older report. */
  since: Date;
  /** When it started to wait. */
  waitingSince: Date;
  /** What a member wrote, each under what it is. An empty one says nothing. */
  words: Record<string, string | null | undefined>;
}

/** Which of these people are adults now. Someone whose age nobody knows isn't one. */
export type AdultsAmong = (userIds: string[]) => Promise<ReadonlySet<string>>;

const active = { user: { status: "active" as const } };
const up = { hiddenAt: null, ...active },
  live = { state: "live" as const, livePullId: { not: null } };
/** What shows under a talk: the talk is up, and so is the reply it answers. */
const inTalk = { talk: up, OR: [{ parentId: null }, { parent: up }] };
const oldest = (reports: { madeAt: Date }[]) => new Date(Math.min(...reports.map(({ madeAt }) => madeAt.getTime())));

async function reviews(): Promise<OpenCase[]> {
  const rows = await prisma().playerReview.findMany({
    where: { ...up, reports: { some: active }, game: live },
    select: {
      id: true,
      words: true,
      changedAt: true,
      reports: { where: active, select: { onAnswer: true, madeAt: true } },
      answer: { select: { words: true, changedAt: true, hiddenAt: true, user: { select: { status: true } } } },
    },
  });
  return rows.flatMap(({ id, words, changedAt, reports, answer }): OpenCase[] => {
    const about = (onAnswer: boolean) => reports.filter(report => report.onAnswer === onAnswer);
    const onReview = about(false),
      onAnswer = about(true),
      post = { purpose: "post", id } as const;
    return [
      // Stars alone say nothing to judge.
      ...(onReview.length && words
        ? [
            {
              ...post,
              kind: "review" as const,
              since: changedAt,
              waitingSince: oldest(onReview),
              words: { review: words },
            },
          ]
        : []),
      ...(onAnswer.length && whole(answer, "user") && !answer.hiddenAt && answer.user.status === "active"
        ? [
            {
              ...post,
              kind: "answer" as const,
              since: answer.changedAt,
              waitingSince: oldest(onAnswer),
              words: { answer: answer.words },
            },
          ]
        : []),
    ];
  });
}

async function talks(): Promise<OpenCase[]> {
  const rows = await prisma().talk.findMany({
    where: { ...up, reports: { some: active } },
    select: {
      id: true,
      title: true,
      body: true,
      changedAt: true,
      reports: { where: active, select: { madeAt: true } },
    },
  });
  return rows.map(({ id, title, body, changedAt, reports }): OpenCase => ({
    purpose: "post",
    kind: "talk",
    id,
    since: changedAt,
    waitingSince: oldest(reports),
    words: { title, talk: body },
  }));
}

async function replies(): Promise<OpenCase[]> {
  const rows = await prisma().talkReply.findMany({
    where: { ...up, ...inTalk, reports: { some: active } },
    select: { id: true, words: true, changedAt: true, reports: { where: active, select: { madeAt: true } } },
  });
  return rows.map(({ id, words, changedAt, reports }): OpenCase => ({
    purpose: "post",
    kind: "reply",
    id,
    since: changedAt,
    waitingSince: oldest(reports),
    words: { reply: words },
  }));
}

/** A message in a help chat never changes. */
async function messages(): Promise<OpenCase[]> {
  const rows = await prisma().helpMessage.findMany({
    where: { hiddenAt: null, reports: { some: active } },
    select: { id: true, words: true, madeAt: true, reports: { where: active, select: { madeAt: true } } },
  });
  return rows.map(({ id, words, madeAt, reports }): OpenCase => ({
    purpose: "report",
    kind: "message",
    id,
    since: madeAt,
    waitingSince: oldest(reports),
    words: { message: words },
  }));
}

/** The latest of these moments. */
export const latest = (first: Date, ...others: (Date | null | undefined)[]) =>
  new Date(Math.max(first.getTime(), ...others.map(time => time?.getTime() ?? 0)));

/**
 * When what these games and pages say last changed, by kind and id. A game that is out can show its change only once a person
 * says yes to it, so that moment counts too. One that never changed isn't here.
 */
export async function lastChanges(things: { kind: string; id: string }[]): Promise<Map<string, Date>> {
  const ids = (kind: string) => things.filter(thing => thing.kind === kind).map(({ id }) => id);
  const games = await prisma().game.findMany({
    where: { id: { in: ids("game") } },
    select: {
      id: true,
      changedAt: true,
      reviews: {
        where: { decision: "accepted" },
        orderBy: { decidedAt: "desc" },
        take: 1,
        select: { decidedAt: true },
      },
    },
  });
  const pages = await prisma().makerPage.findMany({
    where: { userId: { in: ids("page") } },
    select: { userId: true, updatedAt: true, links: { select: { updatedAt: true } } },
  });
  const changes = new Map(
    pages.map(({ userId, updatedAt, links }) => [
      "page " + userId,
      latest(updatedAt, ...links.map(link => link.updatedAt)),
    ]),
  );
  for (const {
    id,
    changedAt,
    reviews: [accepted],
  } of games) {
    const first = changedAt ?? accepted?.decidedAt;
    if (first) changes.set("game " + id, latest(first, accepted?.decidedAt));
  }
  return changes;
}

/** A link goes only while its owner is an adult, as with every other look at one. No birthday is read here, so whoever asks says who is. */
async function pages(adultsAmong: AdultsAmong): Promise<OpenCase[]> {
  const rows = await prisma().makerPage.findMany({
    where: { user: { pageReportsReceived: { some: {} } } },
    select: {
      userId: true,
      name: true,
      oneLine: true,
      links: { select: { title: true, url: true } },
      user: { select: { pageReportsReceived: { select: { madeAt: true } } } },
    },
  });
  const changes = await lastChanges(rows.map(({ userId }) => ({ kind: "page", id: userId }))),
    adults = await adultsAmong(rows.map(({ userId }) => userId));
  return rows
    .filter(row => whole(row, "user") && row.user.pageReportsReceived.length)
    .map(({ userId, name, oneLine, links, user }): OpenCase => {
      const waitingSince = oldest(user.pageReportsReceived);
      return {
        purpose: "report",
        kind: "page",
        id: userId,
        since: latest(waitingSince, changes.get("page " + userId)),
        waitingSince,
        words: {
          name,
          "one line": oneLine,
          links: (adults.has(userId) ? links : []).map(({ title, url }) => title + " " + url).join("\n"),
        },
      };
    });
}

async function reportedGames(): Promise<OpenCase[]> {
  const rows = await prisma().game.findMany({
    where: { reports: { some: {} } },
    select: { id: true, name: true, oneLine: true, about: true, reports: { select: { madeAt: true } } },
  });
  const changes = await lastChanges(rows.map(({ id }) => ({ kind: "game", id })));
  return rows
    .filter(({ reports }) => reports.length)
    .map(({ id, name, oneLine, about, reports }): OpenCase => {
      const waitingSince = oldest(reports);
      return {
        purpose: "report",
        kind: "game",
        id,
        since: latest(waitingSince, changes.get("game " + id)),
        waitingSince,
        words: { name, "one line": oneLine, about },
      };
    });
}

/** What a maker wants to change on a game that is out, when it is words. */
function heldWords(answers: unknown, part: string) {
  const said =
    answers && typeof answers === "object" && part in answers ? (answers as Record<string, unknown>)[part] : null;
  return typeof said === "string" ? said : null;
}

/** When what a maker wants out last changed. */
export const sentAt = ({ pendingSince, changedAt }: { pendingSince: Date; changedAt: Date | null }) =>
  changedAt && changedAt > pendingSince ? changedAt : pendingSince;

const sentIn = {
  state: { in: ["waiting" as const, "live" as const] },
  pendingSince: { not: null },
  pendingPullId: { not: null },
  pullProblem: null,
};
const onItsDay = { goesOutOn: { not: null }, outcome: null };
/** Whether there is a call on it that waits for its decision day, about the version that waits. `reviews` are those `onItsDay`. */
const decided = ({
  state,
  pendingPullId,
  changedAt,
  reviews,
}: {
  state: string;
  pendingPullId: string | null;
  changedAt: Date | null;
  reviews: { pullId: string; decidedAt: Date }[];
}) =>
  state === "waiting" &&
  reviews.some(({ pullId, decidedAt }) => pullId === pendingPullId && !(changedAt && changedAt > decidedAt));

/** Games waiting for a person, new ones and changes alike, but none that is decided. */
async function waitingGames(): Promise<OpenCase[]> {
  const rows = await prisma().game.findMany({
    where: sentIn,
    select: {
      id: true,
      name: true,
      oneLine: true,
      about: true,
      contentNote: true,
      heldAnswers: true,
      state: true,
      pendingPullId: true,
      pendingSince: true,
      changedAt: true,
      reviews: { where: onItsDay, select: { pullId: true, decidedAt: true } },
      updates: {
        where: { OR: [{ waiting: true }, { heldTitle: { not: null } }, { heldBody: { not: null } }] },
        select: { title: true, body: true, heldTitle: true, heldBody: true },
      },
      pendingPull: { select: { scan: { select: { flags: true, outsideHosts: true, unlistedHosts: true } } } },
    },
  });
  return rows.flatMap((row): OpenCase[] => {
    const { id, pendingSince, changedAt, updates, pendingPull, ...game } = row;
    if (!pendingSince || decided(row)) return [];
    const scan = pendingPull?.scan,
      next = (part: string, now: string | null) => heldWords(game.heldAnswers, part) ?? now;
    return [
      {
        purpose: "game",
        kind: "game",
        id,
        waitingSince: pendingSince,
        since: sentAt({ pendingSince, changedAt }),
        words: {
          name: next("name", game.name),
          "one line": next("one_line", game.oneLine),
          about: next("about", game.about),
          "content note": game.contentNote,
          updates: updates
            .map(({ title, body, heldTitle, heldBody }) => (heldTitle ?? title) + "\n" + (heldBody ?? body))
            .join("\n"),
          "file check": scan?.flags.join(", "),
          "other websites": scan && [...new Set([...scan.outsideHosts, ...scan.unlistedHosts])].join(", "),
        },
      },
    ];
  });
}

/** Everything the AI can be asked about, the longest wait first. `games` is whether it checks games sent in. */
export async function openCases({
  games,
  adultsAmong,
}: {
  games: boolean;
  adultsAmong: AdultsAmong;
}): Promise<OpenCase[]> {
  const found = await Promise.all([
    reviews(),
    talks(),
    replies(),
    messages(),
    pages(adultsAmong),
    reportedGames(),
    games ? waitingGames() : [],
  ]);
  return found.flat().sort((a, b) => a.waitingSince.getTime() - b.waitingSince.getTime() || (a.id < b.id ? -1 : 1));
}

/** What the Owner has a case about, named as that case names it: it is theirs alone until they say that it isn't harm. */
const ownersWords = async () =>
  (
    await prisma().childSafetyCase.findMany({
      where: { kind: "words", wasUp: true, notHarmAt: null },
      select: { key: true },
    })
  ).map(({ key }) => key);
/**
 * The posts the AI hid that still wait for a person, the longest wait first, and how many there are in all. A row stays open when
 * its writer deletes the post, and then nothing waits. Nor does one whose words the Owner has a case about.
 */
export async function hiddenIds(most: number) {
  const owners = await ownersWords();
  return prisma().$queryRaw<{ id: string; total: number }[]>`
  SELECT h.id, count(*) OVER ()::int AS total FROM "HeldPost" h
  LEFT JOIN "PlayerReview" r ON h.kind = 'review' AND r.id = h."postId"
  LEFT JOIN "ReviewAnswer" a ON h.kind = 'answer' AND a."reviewId" = h."postId"
  LEFT JOIN "Talk" t ON h.kind = 'talk' AND t.id = h."postId"
  LEFT JOIN "TalkReply" p ON h.kind = 'reply' AND p.id = h."postId"
  WHERE h."decidedAt" IS NULL AND coalesce(r."hiddenAt", a."hiddenAt", t."hiddenAt", p."hiddenAt") IS NOT NULL
    AND coalesce(r."hiddenById", a."hiddenById", t."hiddenById", p."hiddenById") IS NULL
    AND NOT ('words/' || h.kind::text || '/' || h."postId" || '.txt') = ANY(${owners}::text[])
  ORDER BY h."hiddenAt", h.id LIMIT ${most}`;
}

/** The short words on somebody's page. */
const isLabel = (kind: string) => kind === "name" || kind === "line" || kind === "handle" || kind === "link";
/** The most cards one look reads. Staff who are further behind than that see the worst first all the same. */
const MOST_FLAGS = 1000;
/**
 * What our AI wants a person to look at: posts that are still up, names, lines, addresses and links, up or hidden by it, and people who
 * posted more than it looks at in full. Those it would have hidden come first, then the longest wait. A post that is reported or hidden too
 * waits in that list alone, and one decision there ends both. A private message is here only while our AI hides it. One of those, a name,
 * a line or a link that was locked is the Owner's alone.
 */
export async function waitingFlags() {
  const flags = await prisma().aiFlag.findMany({
    where: { kind: { notIn: ["care", "fan_clip"] }, decidedAt: null, person: { status: "active" } },
    orderBy: [{ wouldHide: "desc" }, { at: "asc" }, { id: "asc" }],
    take: MOST_FLAGS,
    select: { id: true, kind: true, thingId: true, personId: true, reason: true, wouldHide: true, at: true },
  });
  const ids = (kind: string) => ({ in: flags.flatMap(flag => (flag.kind === kind ? [flag.thingId] : [])) }),
    quiet = { none: active };
  const [reviews, answers, talks, replies, pictures, hidden, owners, locked] = await Promise.all([
    prisma().playerReview.findMany({
      where: { ...up, id: ids("review"), game: live, reports: { none: { onAnswer: false, ...active } } },
      select: { id: true },
    }),
    prisma().playerReview.findMany({
      where: {
        ...up,
        id: ids("answer"),
        game: live,
        answer: { is: up },
        reports: { none: { onAnswer: true, ...active } },
      },
      select: { id: true },
    }),
    prisma().talk.findMany({ where: { ...up, id: ids("talk"), reports: quiet }, select: { id: true } }),
    prisma().talkReply.findMany({
      where: { ...up, ...inTalk, id: ids("reply"), reports: quiet },
      select: { id: true },
    }),
    prisma().mediaCheck.findMany({
      where: { state: "shown", id: { in: [...ids("photo").in, ...ids("banner").in] } },
      select: { id: true },
    }),
    prisma().helpMessage.findMany({
      where: { id: ids("message"), hiddenAt: { not: null }, hiddenById: null },
      select: { id: true },
    }),
    ownersWords(),
    prisma().aiFlag.findMany({
      where: {
        decision: "locked",
        personId: { in: flags.flatMap(({ kind, personId }) => (isLabel(kind) ? [personId] : [])) },
      },
      select: { kind: true, thingId: true },
    }),
  ]);
  const messages = hidden.filter(({ id }) => !owners.includes(`words/message/${id}.txt`));
  const waits = new Map(
    Object.entries({
      review: reviews,
      answer: answers,
      talk: talks,
      reply: replies,
      message: messages,
      photo: pictures,
      banner: pictures,
    }).map(([kind, rows]) => [kind, new Set(rows.map(({ id }) => id))]),
  );
  return flags.filter(
    ({ kind, thingId }) =>
      kind === "person" ||
      waits.get(kind)?.has(thingId) ||
      (isLabel(kind) && !locked.some(one => one.kind === kind && one.thingId === thingId)),
  );
}

/** The people who may want to hurt themselves, the longest wait first. Somebody whose account is about to go still needs a person. */
export const waitingCare = () =>
  prisma().aiFlag.findMany({
    where: { kind: "care", decidedAt: null, person: { status: { not: "deleted" } } },
    orderBy: [{ at: "asc" }, { id: "asc" }],
    select: { id: true, thingId: true, personId: true, at: true },
  });

/**
 * Leaves out the check of each link that has a card of our AI, or that the Owner has a case about. A check hides it, and it is listed
 * once: on that card, or for nobody but the Owner.
 */
export async function notOnCards() {
  const cards = await prisma().aiFlag.findMany({
    where: { kind: "link", OR: [{ decidedAt: null }, { decision: "locked" }] },
    select: { thingId: true },
  });
  return { NOT: { kind: "link" as const, key: { in: cards.map(({ thingId }) => thingId) } } };
}

/** What waits for a person in each room, as plain counts. A report on a post that doesn't show waits for nobody. */
export async function waitingCounts() {
  const unchecked = {
      state: "waiting" as const,
      game: { state: { notIn: ["taken_down" as const, "thrown_away" as const] } },
    },
    listed = await notOnCards();
  const [
    games,
    extras,
    achievements,
    languages,
    editions,
    pages,
    gameReports,
    reviews,
    talks,
    messages,
    checks,
    posts,
    flags,
    care,
    clips,
  ] = await Promise.all([
    prisma().game.findMany({
      where: sentIn,
      select: {
        state: true,
        pendingPullId: true,
        changedAt: true,
        reviews: { where: onItsDay, select: { pullId: true, decidedAt: true } },
      },
    }),
    prisma().extraDraft.count({ where: unchecked }),
    prisma().achievementDraft.count({ where: unchecked }),
    prisma().languageDraft.count({ where: unchecked }),
    prisma().gameEdition.count({ where: unchecked }),
    prisma().pageReport.count(),
    prisma().gameReport.count(),
    prisma().reviewReport.count({
      where: {
        ...active,
        OR: [
          { onAnswer: false, review: { ...up, game: live } },
          { onAnswer: true, review: { ...up, game: live, answer: { is: up } } },
        ],
      },
    }),
    prisma().talkReport.count({ where: { ...active, OR: [{ talk: up }, { reply: { ...up, ...inTalk } }] } }),
    prisma().helpReport.count({ where: { ...active, message: { hiddenAt: null } } }),
    prisma().mediaCheck.count({ where: { state: { in: ["checking", "held"] }, ...listed } }),
    hiddenIds(1),
    waitingFlags(),
    waitingCare(),
    prisma().aiFlag.count({ where: { kind: "fan_clip", decidedAt: null, person: { status: "active" } } }),
  ]);
  return {
    games: games.filter(game => !decided(game)).length + extras + achievements + languages + editions,
    reports: pages + gameReports + reviews + talks + messages,
    held: checks + (posts[0]?.total ?? 0) + flags.length + care.length + clips,
  };
}

/** One account in numbers: what is out, what was reported, and what was decided. */
export async function accountCounts(userId: string) {
  const [games, reports, takenDown, strikes, holds] = await Promise.all([
    prisma().game.count({ where: { makerUserId: userId, state: "live" } }),
    prisma().pageReport.count({ where: { pageUserId: userId } }),
    prisma().pageTakedown.count({ where: { pageUserId: userId } }),
    prisma().accountStrike.count({ where: { userId } }),
    prisma().accountHold.count({ where: { userId } }),
  ]);
  return { gamesOut: games, reportsOnPage: reports, timesPageTakenDown: takenDown, strikes, holds };
}
