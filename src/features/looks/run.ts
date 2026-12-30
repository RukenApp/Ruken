import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { mostOf } from "../../lib/server/ai-cost.ts";
import type { Looker } from "../../lib/server/looker.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Answer, Decider } from "../actions/actions.ts";
import { fanClipsToEncode, gate } from "../creators/creators.ts";
import { finishRemovals } from "../games/games.ts";
import type { MessageChecks } from "../gethelp/gethelp.ts";
import { dropTaken, lookAtGrown } from "../profiles/profiles.ts";
import { aiStops, looksOn, setAside } from "../record/record.ts";
import { wordOf, wordWithoutChild, type Said } from "./levels.ts";
import type { Word } from "./ports.ts";
import { lookAt } from "./questions.ts";
import {
  allOf,
  claim,
  cleanFan,
  close,
  closeOld,
  count,
  finish,
  FREE,
  giveUp,
  handOn,
  HEARD,
  heldOn,
  holdReturned,
  isFile,
  isOld,
  isPicture,
  isPost,
  isResting,
  keep,
  keepLock,
  keepReport,
  later,
  mayPayFor,
  mayReturn,
  PAID,
  printWith,
  read,
  rest,
  saidBefore,
  shutOut,
  tellOfFlood,
  tidy,
  wantFiles,
  type Answered,
  type Kept,
  type Row,
  type SeenPost,
} from "./repository.ts";

// Looks at what people post, once they have their answer (AI moderation spec, sections 2, 7 and 8). A post waits in its own row
// until its look is over, so a run may stop anywhere and lose nothing.

type LookRoot = Pick<AppRoot, "looker" | "looks" | "files"> & { auth?: { production: boolean } };
type Wait = (ms: number) => Promise<void>;
type Run = LookRoot & { since?: Parameters<typeof gate>[3]; clock: Clock; wait: Wait; until: number };
const pause: Wait = ms => new Promise(done => setTimeout(done, ms));

/**
 * Cloudflare stops what goes on after an answer at 30 seconds, and a call about a picture can take 15. So the last one starts by then. A
 * clip takes two calls, of up to 10 and 20 seconds, so only the hourly job looks at one.
 */
const SOON_MS = 13_000;
const SWEEP_MS = 60_000;
/** A row this late was left behind, and anybody's next post takes it along. */
const LATE_MS = 5 * 60_000;
const AT_ONCE = 3,
  AGAIN_MS = 2_000;

/**
 * How a post is looked at now, or null while the looks are off. The free checker goes on while the paid looks rest. `care` asks whether its
 * writer needs help too, and private messages are looked at only with `messages`.
 */
type How = { paid: boolean; care: boolean; messages: boolean };
async function howNow(looker: Looker, now: Date): Promise<How | null> {
  const { looks, rests, care, messages } = await looksOn(looker);
  return looks ? { paid: !rests && !(await isResting(now)), care, messages } : null;
}

/**
 * What the chat between a player and a maker says that our AI checks messages for now, or null while nothing checks them. It names scams
 * only while a clear one would be hidden: the paid looks run and hiding is on. The free checker knows of harm to a child alone.
 */
export async function checksMessages(
  looker: Pick<Looker, "name">,
  clock: Pick<Clock, "epochMs"> = systemClock,
): Promise<MessageChecks | null> {
  if (looker.name === "off") return null;
  const now = new Date(clock.epochMs()),
    { messages, hide, rests } = await looksOn(looker);
  if (!messages) return null;
  const [shut, resting, { stopOf }] = await Promise.all([shutOut(looker, now), isResting(now), aiStops(now)]);
  return shut ? null : hide && !rests && !resting && !stopOf("words") ? "all" : "harm";
}

/** What a call came to, as one code. A refused or unread question about a child counts as the whole call: it decides everything. */
function codeOf(said: Said, word: Word) {
  const child = said.got === "answers" ? (said.answers.child ?? "unread") : said.got;
  return child === "refused" || child === "unread" ? child : "reason" in word ? word.reason : word.say;
}

async function lookAtRow(
  { looker, looks, files, auth, clock, wait, until, since }: Run,
  row: Row,
  how: How | null,
): Promise<unknown> {
  const printOf = printWith(looks),
    now = () => new Date(clock.epochMs()),
    held = heldOn(row) ?? (await holdReturned(row, { looks }, now()));
  // Possible harm to a child that we know of goes to the Owner, whatever became of the switch, the key or the post. No other row is taken while the looks are off.
  if (held) return handOn(row, held, files, now());
  if (!how || looker.name === "off") return;
  // One that waited so long isn't read again first, so a store that is down never keeps it from staff.
  const fan = row.kind === "fan_clip";
  if ((fan || (isPicture(row.kind) && !row.said)) && isOld(row, now())) return giveUp(row, looker, now());
  const peopleLook = fan && !!auth && gate({ auth }, "peopleLook", undefined, since, clock);
  const post = await read(row, files, clock, fan && !!auth && gate({ auth }, "young", undefined, since, clock));
  if (post === "unclean") return giveUp(row, looker, now());
  if (!post) return close(row, "skipped", now());
  const look = lookAt(post.thing, now(), how.care),
    at = now(),
    printed = (sent: typeof look) => printOf(allOf({ ...sent, sound: post.sound?.bytes }));
  const print = printed(look),
    prints = { print, plain: how.care ? printed(lookAt(post.thing, at)) : print, words: printOf(post.wrote) };
  const before = await saidBefore(row, prints, at);
  // A person let just these words stay up, for this post or another. Whether this writer needs help is still asked, as that is about a person.
  if (before.leftUp && !how.care) return close(row, "done", now());
  // Once the Owner said that these words on this post aren't harm to a child, no answer says so again, an old one or a new one.
  const judged: typeof wordOf = (...answer) => {
    const word = (before.notHarm ? wordWithoutChild : wordOf)(...answer);
    return before.leftUp && word.say !== "owner" ? { say: "fine" } : word;
  };
  const asked: Asked = {
    post,
    look,
    care: how.care,
    print,
    judged,
    about: (wrote, kept) => ({
      changedAt: post.changedAt,
      wrote: post.wrote,
      place: post.place,
      was: post.was,
      sent: post.thing.pictures,
      ...prints,
      word: judged(row.kind, wrote, kept.scores),
      kept,
    }),
    end: answer => finish(row, { files, looker, peopleLook }, answer, now()),
  };
  if (before.kept) {
    const answer = asked.about(look.wrote, before.kept);
    await keep(row, answer, now());
    return asked.end(answer);
  }
  if (isOld(row, now())) return giveUp(row, looker, now());
  // Someone who posts more than that in a day gets the free checker for the rest, at once, so harm to a child is always looked for.
  // It can't see that in a picture, so staff get those. They hear of a lot of posts, and never of a lot of new names: only the last one shows.
  const mayPay = await mayPayFor(row, clock);
  if (!mayPay && isSeen(row)) return giveUp(row, looker, now());
  if (!mayPay && isPost(row.kind)) await tellOfFlood(row, now());
  return askChecker({ looker, clock, wait, until }, row, asked, mayPay && how.paid);
}

/** Whether it is a picture, a clip or a file, which the free checker can't look at. */
const isSeen = ({ kind }: Row) => kind === "fan_clip" || isPicture(kind) || isFile(kind);

/** A post that a checker is asked about, and what is done with its answer. */
interface Asked {
  post: Exclude<Awaited<ReturnType<typeof read>>, "unclean" | null | undefined>;
  look: ReturnType<typeof lookAt>;
  care: boolean;
  print: string;
  judged: typeof wordOf;
  /** All there is to say about an answer. `wrote` is what the checker read, which for a clip is also what is said in it. */
  about: <K extends Pick<Kept, "scores">>(wrote: string, kept: K) => Omit<Answered, "kept"> & { kept: K };
  end: (answer: Answered) => Promise<void>;
}

/** What to look at once the words said in a clip are known. */
const lookWithWords = ({ post: { thing }, care }: Asked, { kind }: Row, words: string, at: Date) =>
  lookAt({ ...thing, wrote: kind === "fan_clip" ? [thing.wrote, words].filter(Boolean).join("\n") : words }, at, care);

/** Asks the checker until it answers, or there is a reason to stop, and does what follows from it. */
async function askChecker(
  { looker, clock, wait, until }: Pick<Run, "clock" | "wait" | "until"> & { looker: Exclude<Looker, { name: "off" }> },
  row: Row,
  asked: Asked,
  paid: boolean,
): Promise<unknown> {
  const now = () => new Date(clock.epochMs());
  let { look } = asked,
    { sound } = asked.post,
    again = false,
    unheard = false;
  for (;;) {
    const at = now(),
      aside = paid
        ? await setAside({ lane: isSeen(row) ? "pictures" : "words", micros: mostOf(looker, sound ?? look), at })
        : "free";
    // Whatever stops the money, a call that cost too much included, the free checker goes on. It hides only possible harm to a child.
    const hold = typeof aside === "string" ? null : aside;
    // It takes no clip, so one waits up to a day for money, and a person decides without our AI.
    if (!hold && (row.kind === "fan_clip" || row.kind === "clip")) return later(row, now());
    const { costMicros, ...got } = !hold
      ? { ...(await looker.glance(look)), costMicros: 0 }
      : sound
        ? await looker.hear(sound)
        : await looker.look(look);
    const call = (answer: string) => ({
      at,
      port: "decisions" as const,
      adapter: looker.name,
      purpose: !hold ? FREE : sound ? HEARD : PAID,
      subjectKind: row.kind,
      subjectId: row.thingId,
      answer,
    });
    // The sound of a clip comes first, as what is said in it goes with its stills. Those words are kept nowhere, so another try hears it again.
    if (got.got === "words" || (sound && got.got === "unread")) {
      await count(row, hold, call(got.got), costMicros);
      if (got.got === "words") look = lookWithWords(asked, row, got.words, at);
      else unheard = true;
      sound = null;
      continue;
    }
    if (got.got === "answers" || got.got === "flags" || got.got === "refused" || got.got === "unread") {
      const { code, kept } = keptOf(asked, row, look.wrote, got, { unheard, paid: !!hold });
      const aiCallId = await count(row, hold, call(code), costMicros, asked.about(look.wrote, kept));
      return asked.end(asked.about(look.wrote, { ...kept, aiCallId }));
    }
    await count(row, hold, call(got.got), costMicros);
    if (got.got === "mistake") return giveUp(row, looker, now());
    if (got.got !== "later" && hold) return rest(row, got.got, now());
    if (got.got !== "later" || again || clock.epochMs() + AGAIN_MS > until) return later(row, now());
    await wait(AGAIN_MS);
    again = true;
  }
}

/** What is written down of an answer. One that couldn't be read or heard says nothing about the same words next time. Nor does the free checker, but for harm to a child. */
function keptOf(
  { judged, print }: Asked,
  { kind }: Row,
  wrote: string,
  got: Said,
  { unheard, paid }: { unheard: boolean; paid: boolean },
) {
  const scores: Said =
      unheard && got.got === "answers" ? { ...got, answers: { ...got.answers, sound: "unread" } } : got,
    word = judged(kind, wrote, scores),
    code = codeOf(scores, word),
    forgotten = code === "unread" || unheard || (!paid && word.say !== "owner");
  return { code, kept: { said: forgotten ? null : print, scores } };
}

/**
 * Looks at rows until there are none, there were `most`, or the time is up. Answers how many it took. While the looks are off, or
 * there is no checker, it asks nothing and takes only what holds possible harm to a child already. With `whose` it runs after an answer,
 * so it leaves the clips.
 */
async function lookAtRows(
  run: Run,
  most: number,
  whose?: { personId?: string; lateMs?: number },
  only?: string,
): Promise<number> {
  let taken = 0;
  for (; taken < most && run.clock.epochMs() <= run.until; taken++) {
    const fans = !whose && !!run.auth && gate({ auth: run.auth }, "uploads", undefined, run.since, run.clock);
    const now = new Date(run.clock.epochMs()),
      how = run.looker.name === "off" ? null : await howNow(run.looker, now),
      row = await claim(now, { ...whose, harmOnly: !how, messages: how?.messages, clips: !whose, fans, only });
    if (!row) break;
    try {
      await lookAtRow(run, row, how);
      if (row.kind === "fan_clip") await cleanFan(run.files, row.thingId, new Date(run.clock.epochMs()));
      if (isPicture(row.kind)) await dropTaken(run.files, new Date(run.clock.epochMs()), row.thingId);
    } catch {
      // The row is free again once its time is over. What went wrong stays out of the error, which could hold somebody's words.
      captureException(new Error(`A look at a ${row.kind} isn't finished`));
    }
  }
  return taken;
}

/** The encoder waits for one submitted round. The hourly job can claim the same row if this request never arrives. */
export function lookAtClip(
  root: LookRoot,
  thingId: string,
  clock = systemClock,
  wait = pause,
  since?: Run["since"],
): Promise<number> {
  return lookAtRows({ ...root, since, clock, wait, until: clock.epochMs() + SWEEP_MS }, 1, undefined, thingId);
}

/**
 * Hides what posts say again while the Owner has a case about just those words. It asks nobody, so it goes on while the looks are off
 * and with no checker: after each save, for what that person wrote, and every hour.
 */
async function lockReturned({ looks, files, clock }: Run, personId?: string): Promise<void> {
  const now = () => new Date(clock.epochMs());
  for (const about of await mayReturn(personId)) {
    try {
      const held = await holdReturned(about, { looks }, now());
      if (held) await handOn(about, held, files, now());
    } catch {
      captureException(new Error(`A ${about.kind} says again what the Owner has a case about, and isn't locked yet`));
    }
  }
}

/** Looks at what this person just posted, and at a few posts that were left behind, after the answer they get. */
export function lookSoon(
  root: LookRoot & Pick<AppRoot, "runInBackground">,
  personId: string,
  clock = systemClock,
  wait = pause,
): void {
  const { looker, looks, files } = root;
  root.runInBackground(async () => {
    const run = { looker, looks, files, clock, wait, until: clock.epochMs() + SOON_MS };
    await lockReturned(run, personId);
    if (looker.name === "off") return;
    await lookAtRows(run, AT_ONCE, { personId });
    await lookAtRows(run, AT_ONCE, { lateMs: LATE_MS });
  });
}

/** Hands on what saving a post answered. Once it is saved, it is looked at. */
export async function andLook(
  root: Parameters<typeof lookSoon>[0],
  personId: string,
  saving: Promise<Answer>,
): Promise<Answer> {
  const answer = await saving;
  if (typeof answer === "object" && "result" in answer) lookSoon(root, personId);
  return answer;
}

/** Keeps the number of a report the Owner made, and a copy of what the post says by now when that hides it. The hourly job tries that copy again. */
export async function reportWords(
  caseId: string,
  number: string,
  by: Decider,
  { files, looks }: Pick<AppRoot, "files" | "looks">,
  clock = systemClock,
): Promise<"done" | "gone" | "off"> {
  const { result, more } = await keepReport(caseId, number, by, { looks }, clock);
  try {
    if (more) await handOn(more.about, more.held, files, new Date(clock.epochMs()));
  } catch {
    captureException(new Error("The newer words of a reported post have no case yet"));
  }
  return result;
}

/** Whether staff can lock a post: only once the live Privacy page says what that keeps. */
export const mayLockPosts = ({ postLockSince }: Pick<AppRoot["looks"], "postLockSince">) => !!postLockSince;

/**
 * Locks a post that could harm a child, for someone on staff who read it: it is hidden, and the Owner gets a case with a copy of its
 * words. After `done` and `waits` nobody else can see the post. With `waits` our store couldn't keep the copy yet, so the Owner has no
 * case, and the hourly job tries that again. Any other answer changed nothing. `off`: the Privacy page doesn't cover it yet.
 */
export async function lockPost(
  seen: SeenPost,
  by: Decider,
  room: "held" | "reports",
  { files, looks }: Pick<AppRoot, "files" | "looks">,
  clock = systemClock,
) {
  if (!mayLockPosts(looks)) return "off";
  const { result, more } = await keepLock(seen, by, room, { looks }, clock);
  try {
    if (more) await handOn(more.about, more.held, files, new Date(clock.epochMs()));
  } catch {
    captureException(new Error("A post that a person locked has no case yet"));
    return "waits";
  }
  return result;
}

/**
 * The hourly job: hides what came back, closes what waited too long, has what someone put up before they turned 18 and what is new in a
 * game wait, looks at what waits for a minute, deletes what was taken away during a look that is over or never ended, and tidies up.
 * Answers how many it took.
 */
export async function sweepLooks(
  { looker, looks, files, auth }: LookRoot,
  clock = systemClock,
  wait = pause,
): Promise<number> {
  const now = () => new Date(clock.epochMs()),
    run = { looker, looks, files, auth, clock, wait, until: clock.epochMs() + SWEEP_MS };
  await lockReturned(run);
  await closeOld(now());
  // If the alarm never reached the app, record its finished rounds before taking the hourly queue.
  if (auth && gate({ auth }, "uploads", undefined, undefined, clock)) {
    try {
      await fanClipsToEncode(files, clock);
    } catch {
      captureException(new Error("Fan clip sizes could not be recorded"));
    }
  }
  try {
    await lookAtGrown(looker, clock);
  } catch {
    captureException(new Error("What someone put up before they turned 18 doesn't wait for a look yet"));
  }
  try {
    await wantFiles(looker, clock);
  } catch {
    captureException(new Error("What is new in a game doesn't wait for a look yet"));
  }
  const taken = await lookAtRows(run, Infinity);
  await dropTaken(files, now());
  await finishRemovals(files, clock);
  await tidy(files, now());
  return taken;
}
