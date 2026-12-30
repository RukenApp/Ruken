import { systemClock, type Clock } from "../../lib/clock.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import { pickHistoryWords } from "../../lib/words/history/index.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import {
  codeFrom,
  GameError,
  hasUndo,
  isCode,
  noteIn,
  percentOf,
  playersOf,
  same,
  text,
  undoneAtOnce,
  whyBack,
  type MakerGame,
} from "../games/games.ts";
import {
  achievementsFor,
  changingAchievements,
  saidOf,
  type AchievementAnswers,
  type AchievementStore,
  type WhichAchievement,
} from "./repository.ts";

const w = inAsked(pickSellingWords),
  changesWords = inAsked(language => pickChangesWords(language).wrong);
/** The most a game has at once. Retired ones don't count. */
export const ACHIEVEMENTS_MAX = 100;
const missing = () => new GameError(w.missing, 404);

/** One line that a maker typed. Broken letters are refused, and so are control characters, except the white space among them. */
export function line(value: unknown, most: number, problem: string) {
  const said = text(value).trim().replace(/\s+/g, " ");
  if (!said || [...said].length > most || !said.isWellFormed() || /\p{Cc}/u.test(said)) throw new GameError(problem);
  return said;
}

/** What a maker said, checked. Only what they said is in it, and anything Ruken didn't ask is refused. */
function answersIn(input: Record<string, unknown>): Partial<AchievementAnswers> {
  const { code, name, how, secret, ...other } = input,
    said: Partial<AchievementAnswers> = {};
  if (!Object.keys(input).length || Object.keys(other).length) throw new GameError(w.failed);
  if (code !== undefined) {
    if (!isCode(code)) throw new GameError(w.wrong.code);
    said.code = code;
  }
  if (name !== undefined) said.title = line(name, 40, w.wrong.name);
  if (how !== undefined) said.description = line(how, 80, w.wrong.how);
  if (secret !== undefined) {
    if (typeof secret !== "boolean") throw new GameError(w.wrong.secret);
    said.hidden = secret;
  }
  return said;
}

/** The code its maker gave, or one made from the name. No other achievement of the game has it: out, retired or new. */
async function codeFor(
  kept: AchievementStore,
  { title = "", code = codeFrom(title) }: Partial<AchievementAnswers>,
  mine?: string,
) {
  if (!code) throw new GameError(w.wrong.noCode);
  const { listed, draft } = await kept.achievementBy({ code });
  if (listed || (draft && draft.id !== mine)) throw new GameError(w.wrong.codeUsed, 409);
  return code;
}

/**
 * Changes what the maker is working on, or starts a change beside the achievement that is out. Players keep that one until a
 * person accepts the change. One put back to what players have is no change any more, so it goes. Answers the achievement's id.
 */
async function change(kept: AchievementStore, which: WhichAchievement, said: Partial<AchievementAnswers>) {
  const { listed, draft } = await kept.achievementBy(which),
    was = listed ?? draft;
  if (!was) throw missing();
  if (listed?.retired) throw new GameError(w.wrong.retired, 409);
  // Once one is sent, the game's own code may use its code. Until then the one its name makes follows the name, typed or not. Any other stays.
  const unsent = draft && !listed && !draft.version;
  if (said.code && said.code !== was.code && !unsent) throw new GameError(w.wrong.codeSent, 409);
  const answers =
      unsent && (said.code || (said.title && draft.code === codeFrom(draft.title)))
        ? { ...said, code: await codeFor(kept, said, draft.id) }
        : said,
    now = draft ?? listed!;
  // Only what differs from what is there. When nothing does, one that waits goes on waiting.
  const next = Object.fromEntries(
    Object.entries(answers).filter(([part, answer]) => answer !== now[part as keyof AchievementAnswers]),
  ) as Partial<AchievementAnswers>;
  if (!Object.keys(next).length) return was.id;
  if (listed) {
    const { id: achievementId, code, title, description, hidden } = listed,
      out = { code, title, description, hidden };
    if (!draft) await kept.addDraft({ achievementId, ...out, ...next });
    else if (
      Object.entries(out).every(([part, answer]) => answer === { ...draft, ...next }[part as keyof AchievementAnswers])
    )
      await kept.dropDraft(draft.id);
    else await kept.saveDraft(draft.id, next);
  } else await kept.saveDraft(was.id, next);
  return was.id;
}

type All = Awaited<ReturnType<typeof achievementsFor>>;
const shown = ({ title, description, hidden }: { title: string; description: string | null; hidden: boolean }) => ({
  name: title,
  how: description,
  secret: hidden,
});
const nameOf = (person: { name: string; makerPage: { name: string } | null } | null) =>
  person && (person.makerPage?.name ?? person.name);
const unfinished = (draft: All["fresh"][number]) => ({
  ...shown(draft),
  state: draft.state,
  words: w.state[draft.state],
  ask: draft.ownerAsk && {
    by: nameOf(draft.ownerAsk.by),
    at: draft.ownerAsk.at,
    back:
      draft.ownerAsk.words === null ? null : { by: nameOf(draft.ownerAsk.back), words: noteIn(draft.ownerAsk.words) },
  },
});

/** A maker's achievements: each that is out or retired with the change beside it, then the new ones. Once one was sent, its code is fixed. */
function view({ listed, fresh }: All, players: number) {
  return [
    ...listed.map(award => {
      const state = award.retired ? ("retired" as const) : ("live" as const);
      return {
        id: award.id,
        code: award.code,
        codeFixed: true,
        ...shown(award),
        state,
        words: w.state[state],
        ask: null,
        percent: percentOf(award.earned, players),
        change: award.change && unfinished(award.change),
      };
    }),
    ...fresh.map(draft => ({
      id: draft.id,
      code: draft.code,
      codeFixed: draft.version > 0,
      ...unfinished(draft),
      percent: null,
      change: null,
    })),
  ];
}

/** What a maker can earn in a test of their own game: each one that isn't retired, by the name they are giving it now. */
export const testAwards = (awards: ReturnType<typeof view>) =>
  awards.flatMap(award =>
    award.state === "retired" ? [] : [{ code: award.code, title: (award.change ?? award).name }],
  );

/**
 * Everything a maker does to their game's achievements. `owner` is their own game, and every change looks again under its lock.
 * While reports aren't `open` (`reportsOpen`), nobody can earn one, so none is sent for a check.
 */
export function makingAchievements(
  owner: MakerGame,
  { open = false, clock = systemClock }: { open?: boolean; clock?: Clock } = {},
) {
  const edits = !!owner.hand?.edits,
    now = () => new Date(clock.epochMs());
  const forOwner = () => {
    if (edits) throw new GameError(changesWords.owner, 403);
  };
  /** What Ruken checks is what an Owner said yes to, so someone who can edit leaves it alone until then. */
  const notWaiting = (draft: { state: string } | null) => {
    if (edits && draft?.state === "waiting") throw new GameError(changesWords.checking, 409);
  };
  /** A game that is off is an Owner's alone. */
  const changing = <T>(work: (kept: AchievementStore) => Promise<T>) =>
    changingAchievements(owner, now(), async kept => {
      if (edits && (await kept.gameIsOff())) throw new GameError(changesWords.off, 403);
      return work(kept);
    });
  const players = async () => (await playersOf(owner.id, new Date(clock.epochMs()))).total;
  /** Players are counted first, so nothing that can fail comes after what is saved. */
  async function save(work: (kept: AchievementStore) => Promise<string>) {
    const total = await players();
    return changing(async kept => {
      const id = await work(kept);
      return view(await kept.all(), total).find(row => row.id === id)!;
    });
  }

  return {
    list: async () => view(await achievementsFor(owner.id), await players()),
    async add(input: Record<string, unknown>) {
      // The table keeps none without a name, and its code comes from the name.
      if (input.name === undefined) throw new GameError(w.wrong.name);
      const said = answersIn(input);
      return save(async kept => {
        if ((await kept.inUse()) >= ACHIEVEMENTS_MAX) throw new GameError(w.achievements.full);
        return kept.addDraft({ ...said, title: said.title!, code: await codeFor(kept, said) });
      });
    },
    async change(which: WhichAchievement, input: Record<string, unknown>) {
      const said = answersIn(input);
      return save(async kept => {
        notWaiting((await kept.achievementBy(which)).draft);
        return change(kept, which, said);
      });
    },
    /** Deletes what the maker is working on: a new achievement, or the change beside one that is out, which stays as it is. */
    remove: (which: WhichAchievement) =>
      changing(async kept => {
        const { listed, draft } = await kept.achievementBy(which);
        if (!draft) throw listed ? new GameError(w.wrong.onlyRetire, 409) : missing();
        notWaiting(draft);
        await kept.dropDraft(draft.id);
      }),
    /**
     * Sends a new achievement, or the change beside one that is out, for a check. It has to say how to earn it, and its game has to
     * be sent, so there is a version to play. One that waits already stays as it is, with its place in the queue. `seen` is what
     * Studio's page showed: what was changed since, in the terminal or on another page, isn't sent unread. From someone who can edit it
     * goes to an Owner first, who sends it.
     */
    async send(which: WhichAchievement, seen?: unknown) {
      if (!open) throw new GameError(w.achievements.closed, 409);
      return save(async kept => {
        const { listed, draft } = await kept.achievementBy(which);
        if (!draft)
          throw listed ? new GameError(listed.retired ? w.wrong.retired : w.wrong.nothingToSend, 409) : missing();
        if (
          seen !== undefined &&
          Object.entries({ code: draft.code, ...shown(draft) }).some(([part, now]) => Object(seen)[part] !== now)
        )
          throw new GameError(w.wrong.changed, 409);
        if (draft.state !== "waiting") {
          // Nothing says who on a studio's team wrote it, so an Owner's send always says what they read.
          if (seen === undefined && owner.hand && !owner.hand.own && !edits)
            throw new GameError(changesWords.award, 409);
          if (draft.description === null) throw new GameError(w.wrong.unfinished);
          if (await kept.gameIsOff()) throw new GameError(w.achievements.gameOff, 409);
          if (!(await kept.canPlay())) throw new GameError(w.wrong.notSent, 409);
          if (edits && owner.hand!.own) throw new GameError(pickHistoryWords(asked()).wrong.sendYourself, 403);
          if (edits) await kept.askOwner(draft.id, owner.hand!.personId, now());
          else {
            await kept.sendDraft(draft.id, now());
            await kept.saidYes(owner, listed?.id ?? draft.id);
          }
        }
        return listed?.id ?? draft.id;
      });
    },
    /** An Owner sends it back to whoever asked, with why. */
    sendBackAsk: (which: WhichAchievement, said: unknown) =>
      save(async kept => {
        forOwner();
        const { listed, draft } = await kept.achievementBy(which),
          why = await whyBack(said, owner.makerUserId);
        if (!draft || !(await kept.sendBackAsk(draft.id, why, owner.hand?.personId, now())))
          throw new GameError(changesWords.gone, 409);
        return listed?.id ?? draft.id;
      }),
    /** Nobody new can earn it, for good, and whoever has it keeps it. A change beside it can't go out any more, so it goes. */
    retire: (which: WhichAchievement) =>
      save(async kept => {
        forOwner();
        const { listed, draft } = await kept.achievementBy(which);
        if (!listed) throw draft ? new GameError(w.wrong.notOut, 409) : missing();
        if (draft) await kept.dropDraft(draft.id);
        if (!listed.retired) await kept.retire(listed.id);
        return listed.id;
      }),
    /** An Owner puts one back to what it said before a line of the game's history, at once when players had that before. */
    undo: (id: number) =>
      changingAchievements(
        owner,
        now(),
        async (kept, games) => {
          forOwner();
          const newer = () => new GameError(pickHistoryWords(asked()).wrong.newer, 409),
            found = await games.lineOf(owner.id, id);
          if (!found?.newest || !hasUndo(found.line)) throw newer();
          const { line } = found,
            { listed, draft } = await kept.achievementBy({ id: line.subjectId! }),
            row = (await kept.things()).find(thing => thing.id === line.subjectId);
          const { off, ...said } = row?.said ?? {},
            before = line.before as unknown as ReturnType<typeof saidOf>;
          if (!row || off || !same(line.after, said)) throw newer();
          const back = { title: before.name, description: before.how!, hidden: before.secret };
          if (draft && listed && same(before, saidOf(listed))) {
            await kept.dropDraft(draft.id);
            return { atOnce: true };
          }
          if (draft) await kept.saveDraft(draft.id, back);
          else if (undoneAtOnce(line, true)) await kept.putBack(listed!.id, back);
          else await kept.addDraft({ achievementId: listed!.id, code: listed!.code, ...back });
          return { atOnce: !draft && undoneAtOnce(line, true) };
        },
        id,
      ),
  };
}
