import { chicagoDayOf, systemClock, type Clock } from "../../lib/clock.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { makeFormat } from "../../lib/words/format.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickHistoryWords } from "../../lib/words/history/index.ts";
import { pickSellingWords } from "../../lib/words/selling/index.ts";
import {
  codeFrom,
  deleteRemoved,
  GameError,
  isCode,
  hasUndo,
  PICTURE_MAX_BYTES,
  same as sameSaid,
  storePicture,
  text,
  undoneAtOnce,
  uploadBytes,
  type MakerGame,
} from "../games/games.ts";
import { lastSeasonDay } from "./season.ts";
import {
  changingExtras,
  extrasFor,
  saidOf,
  type ExtraAnswers,
  type ExtraStore,
  type Which,
} from "./selling-repository.ts";
import type { Store } from "./rows.ts";
import { EXTRA_PRICES, takeHome } from "./take-home.ts";

const w = inAsked(pickSellingWords);
/** The most a game's store holds at once. */
export const EXTRAS_MAX = 20;
/** 16 random hex digits, as every game picture's address has. */
const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, "0")).join("");
const missing = () => new GameError(w.missing, 404);
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

/** What a maker typed. Broken letters are refused, and so are control characters, except the white space among them. */
function words(value: unknown, most: number, problem: string) {
  const said = text(value).trim();
  if (!said || [...said].length > most || !said.isWellFormed() || /[^\P{Cc}\s]/u.test(said))
    throw new GameError(problem);
  return said;
}

/** A day from today to a year from now, in Chicago. A pass is sold until its last day ends, so today still counts. */
function lastDayFrom(value: unknown, clock: Clock) {
  const day = text(value),
    date = new Date(day),
    today = chicagoDayOf(clock.epochMs());
  if (
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    Number.isNaN(+date) ||
    dayOf(date) !== day ||
    day < today ||
    day > lastSeasonDay(today)
  )
    throw new GameError(w.wrong.lastDay);
  return date;
}

/** What a maker said, checked. Only what they said is in it, and anything Ruken didn't ask is refused. */
function answersIn(input: Record<string, unknown>, clock: Clock): Partial<ExtraAnswers> {
  const { code, kind, lastDay, name, says, priceCents, picture, ...other } = input,
    said: Partial<ExtraAnswers> = {};
  // A picture is sent as a file. Here it can only be taken away.
  if (!Object.keys(input).length || Object.keys(other).length || (picture !== undefined && picture !== null))
    throw new GameError(w.failed);
  if (code !== undefined) {
    if (!isCode(code)) throw new GameError(w.wrong.code);
    said.code = code;
  }
  if (kind !== undefined) {
    if (kind !== "keep" && kind !== "pass") throw new GameError(w.wrong.kind);
    said.kind = kind;
    if (kind === "keep") said.lastDay = null;
  }
  if (lastDay !== undefined) said.lastDay = lastDayFrom(lastDay, clock);
  if (name !== undefined) said.name = words(name, 40, w.wrong.name).replace(/\s+/g, " ");
  if (says !== undefined) said.says = words(says, 300, w.wrong.says);
  if (priceCents !== undefined) {
    said.priceCents = EXTRA_PRICES.find(cents => cents === priceCents);
    // The terminal has no list of its own, so this says every price.
    if (!said.priceCents)
      throw new GameError(
        w.wrong.price(
          EXTRA_PRICES.map(cents => makeFormat({ language: asked(), country: "US" }).price(cents, "USD")).join(", "),
        ),
      );
  }
  if (picture === null) said.pictureKey = null;
  return said;
}

/** The code its maker gave, or one made from the name. No other extra of the game has it: accepted or not, on sale or not. */
async function codeFor(extras: ExtraStore, { name = "", code = codeFrom(name) }: Partial<ExtraAnswers>, mine?: string) {
  if (!code) throw new GameError(w.wrong.noCode);
  const { extra, draft } = await extras.extraBy({ code });
  if (extra || (draft && draft.id !== mine)) throw new GameError(w.wrong.codeUsed, 409);
  return code;
}

/** Only a season pass has a last day. */
function dayNeedsPass(said: Partial<ExtraAnswers>, kind: ExtraAnswers["kind"]) {
  if (said.lastDay && (said.kind ?? kind) !== "pass") throw new GameError(w.wrong.kind);
}

const same = (one: unknown, other: unknown) => JSON.stringify(one) === JSON.stringify(other);

/**
 * Changes what the maker is working on, or starts a change beside the accepted extra, from what players see and its version.
 * Players keep the accepted one until a person accepts the change. One put back to what players have is no change any more, so it
 * goes. Answers the extra's id and a picture whose file can go.
 */
async function change(extras: ExtraStore, which: Which, said: Partial<ExtraAnswers>) {
  const { extra, draft } = await extras.extraBy(which),
    was = draft ?? extra;
  if (!was) throw missing();
  dayNeedsPass(said, was.kind);
  // Once an extra is sent, the game's own code may use its code. Until then the one its name makes follows the name, typed or not. Any other stays.
  const unsent = draft && !extra && !draft.version;
  if (said.code && said.code !== was.code && !unsent) throw new GameError(w.wrong.codeSent, 409);
  const answers =
    unsent && (said.code || (said.name && (!draft.code || draft.code === codeFrom(draft.name ?? ""))))
      ? { ...said, code: await codeFor(extras, said, draft.id) }
      : said;
  // Only what differs from what is there. When nothing does, one that waits goes on waiting. Written out, two dates of one day are equal.
  const next = Object.fromEntries(
    Object.entries(answers).filter(([part, answer]) => !same(answer, was[part as keyof ExtraAnswers])),
  ) as Partial<ExtraAnswers>;
  if (!Object.keys(next).length) return { id: extra?.id ?? was.id, unused: null };
  if (extra) {
    const { id: extraId, code, kind, name, says, priceCents, pictureKey, lastDay, version } = extra,
      out = { code, kind, name, says, priceCents, pictureKey, lastDay };
    if (!draft) await extras.addDraft({ extraId, version, ...out, ...next });
    else if (
      Object.entries(out).every(([part, answer]) => same(answer, { ...draft, ...next }[part as keyof ExtraAnswers]))
    )
      await extras.dropDraft(draft.id);
    else await extras.saveDraft(draft.id, next);
  } else await extras.saveDraft(was.id, next);
  const old = said.pictureKey === undefined ? null : was.pictureKey;
  return { id: extra?.id ?? was.id, unused: old && (await extras.pictureIsFree(old)) ? old : null };
}

type Row = Awaited<ReturnType<typeof extrasFor>>["fresh"][number];
/** Whether every question has an answer. A picture is the maker's choice, and only a season pass has a last day. */
const whole = ({ code, name, says, priceCents, kind, lastDay }: Row) =>
  code !== null && name !== null && says !== null && priceCents !== null && (kind === "pass") === (lastDay !== null);
const shown = ({ kind, name, says, priceCents, pictureKey, lastDay }: Omit<Row, "state">) => ({
  kind,
  name,
  says,
  priceCents,
  youGetCents: priceCents === null ? null : takeHome(priceCents),
  picture: pictureKey && "/media/" + pictureKey,
  lastDay: lastDay && dayOf(lastDay),
});
const unfinished = (draft: Row) => ({ ...shown(draft), state: draft.state, words: w.state[draft.state] });

/** A maker's extras: each accepted one with the change beside it, then the new ones. Once one was sent, its code is fixed. */
function view({ accepted, fresh }: Awaited<ReturnType<typeof extrasFor>>, clock: Clock) {
  const today = chicagoDayOf(clock.epochMs());
  return [
    ...accepted.map(extra => {
      const state = extra.offAt
        ? ("off" as const)
        : extra.lastDay && today > dayOf(extra.lastDay)
          ? ("over" as const)
          : ("in_store" as const);
      return {
        id: extra.id,
        code: extra.code,
        codeFixed: true,
        ...shown(extra),
        state,
        words: w.state[state],
        sold: extra.sold,
        change: extra.change && unfinished(extra.change),
      };
    }),
    ...fresh.map(draft => ({
      id: draft.id,
      code: draft.code,
      codeFixed: draft.version > 0,
      ...unfinished(draft),
      sold: 0,
      change: null,
    })),
  ];
}

/**
 * The store a maker tries in a test of their own game (section 6.4): every extra whose questions all have an answer, as they are
 * working on it now, sent or not. None is owned yet, and it asks nobody whether buying is open. One that they took out is in it,
 * because whoever bought it still has it.
 */
export function testStore(extras: ReturnType<typeof view>, clock: Clock = systemClock): Store {
  const today = chicagoDayOf(clock.epochMs());
  return {
    state: "open",
    step: "card",
    rows: extras.flatMap(extra => {
      const { id, code } = extra,
        { kind, name, says, priceCents, picture, lastDay } = extra.change ?? extra;
      if (
        code === null ||
        name === null ||
        says === null ||
        priceCents === null ||
        (kind === "pass") !== (lastDay !== null)
      )
        return [];
      return [
        {
          id,
          code,
          kind,
          name,
          says,
          priceCents,
          picture,
          lastDay,
          over: lastDay !== null && today > lastDay,
          version: 1,
          owned: false,
          paying: null,
          pressed: false,
        },
      ];
    }),
  };
}

/**
 * Deletes a picture nothing names any more, only once that is saved, and outside an upload, so a failure here can't take the new
 * one too. Then the file stays where nobody can load it, and whoever pressed still hears that it was saved. One that our AI looks at
 * now, or that could harm a child, stays for the Owner until the hourly job knows (`deleteRemoved`).
 */
export async function dropPicture(files: FileStore, key: string | null, clock: Clock) {
  if (!key) return;
  try {
    await deleteRemoved(files, [key], clock);
  } catch (error) {
    console.error(`${key} is unused and could not be deleted: ${error instanceof Error ? error.name : "unknown"}`);
  }
}

/** Everything a maker does to their game's extras. `owner` is their own game, and every change looks again under its lock. */
export function makingExtras(files: FileStore, owner: MakerGame, clock: Clock = systemClock, random = randomKey) {
  const now = () => new Date(clock.epochMs());
  const read = async (extras: ExtraStore, id: string) => view(await extras.all(), clock).find(row => row.id === id)!;
  const save = (which: Which, said: Partial<ExtraAnswers>) =>
    changingExtras(owner, now(), async extras => {
      const done = await change(extras, which, said);
      return { row: await read(extras, done.id), unused: done.unused };
    });
  async function tidy({ row, unused }: Awaited<ReturnType<typeof save>>) {
    await dropPicture(files, unused, clock);
    return row;
  }

  return {
    list: async () => view(await extrasFor(owner.id), clock),
    /** A new extra with whatever its maker has said so far. It has a code once it has a name, or its maker gives one. */
    async add(input: Record<string, unknown>) {
      const said = answersIn(input, clock),
        { kind = "keep" } = said;
      dayNeedsPass(said, kind);
      return changingExtras(owner, now(), async extras => {
        if ((await extras.inStore()) >= EXTRAS_MAX) throw new GameError(w.store.full);
        return read(
          extras,
          await extras.addDraft({
            ...said,
            kind,
            ...((said.name ?? said.code) && { code: await codeFor(extras, said) }),
          }),
        );
      });
    },
    change: async (which: Which, input: Record<string, unknown>) => tidy(await save(which, answersIn(input, clock))),
    async picture(which: Which, request: Request) {
      const bytes = await uploadBytes(request, PICTURE_MAX_BYTES, pickMakerWords(asked()).media.largePicture);
      return tidy(await storePicture(files, owner, bytes, random, ({ key }) => save(which, { pictureKey: key })));
    },
    /** Deletes what the maker is working on: a new extra, or the change beside an accepted one, which stays as it is. */
    async remove(which: Which) {
      await dropPicture(
        files,
        await changingExtras(owner, now(), async extras => {
          const { extra, draft } = await extras.extraBy(which);
          if (!draft) throw extra ? new GameError(w.wrong.noChange, 409) : missing();
          await extras.dropDraft(draft.id);
          return draft.pictureKey && (await extras.pictureIsFree(draft.pictureKey)) ? draft.pictureKey : null;
        }),
        clock,
      );
    },
    /**
     * Sends a new extra, or the change beside an accepted one, for a check. It has to be whole, and its game sent, so there is a
     * version to play. One that waits already stays as it is, with its place in the queue. `seen` is what Studio's page showed:
     * what was changed since, in the terminal or on another page, isn't sent unread.
     */
    send: (which: Which, seen?: unknown) =>
      changingExtras(owner, now(), async extras => {
        const { extra, draft } = await extras.extraBy(which);
        if (!draft) throw extra ? new GameError(w.wrong.nothingToSend, 409) : missing();
        if (
          seen !== undefined &&
          Object.entries({ code: draft.code, ...shown(draft) }).some(([part, now]) => Object(seen)[part] !== now)
        )
          throw new GameError(w.wrong.changed, 409);
        if (draft.state !== "waiting") {
          if (!whole(draft)) throw new GameError(w.wrong.unfinished);
          // The day was right when they picked it. On the day itself players can still buy it.
          if (draft.lastDay && dayOf(draft.lastDay) < chicagoDayOf(clock.epochMs()))
            throw new GameError(w.wrong.lastDay);
          if (await extras.gameIsOff()) throw new GameError(w.store.gameOff, 409);
          if (!(await extras.canPlay())) throw new GameError(w.wrong.notSent, 409);
          await extras.sendDraft(draft.id, new Date(clock.epochMs()));
          await extras.saidYes(owner, extra?.id ?? draft.id);
        }
        return read(extras, extra?.id ?? draft.id);
      }),
    /** Takes an accepted extra out of the store at once, or puts it back as it was accepted. Whoever bought it keeps it. */
    setOff: async (which: Which, off: boolean) =>
      changingExtras(owner, now(), async extras => {
        const { extra } = await extras.extraBy(which);
        if (!extra) throw missing();
        if (!off && extra.offAt && (await extras.inStore()) >= EXTRAS_MAX) throw new GameError(w.store.full);
        if (off !== !!extra.offAt) await extras.setOff(extra.id, off ? new Date(clock.epochMs()) : null);
        return read(extras, extra.id);
      }),
    /**
     * Puts an extra back to what it was before a line of the game's history. What players had before is in the store again at once. While a
     * change to it is being worked on or checked, that comes first.
     */
    undo: (id: number) =>
      changingExtras(
        owner,
        now(),
        async (extras, games) => {
          const newer = () => new GameError(pickHistoryWords(asked()).wrong.newer, 409),
            found = await games.lineOf(owner.id, id);
          if (!found?.newest || !hasUndo(found.line)) throw newer();
          const { line } = found,
            { extra, draft } = await extras.extraBy({ id: line.subjectId! }),
            row = (await extras.things()).find(thing => thing.id === line.subjectId);
          if (!row) throw newer();
          const { off, ...before } = line.before as { off?: boolean; lastDay?: string | null } & Partial<ExtraAnswers>,
            { off: isOff, ...said } = row.said;
          if (off !== undefined) {
            if (!extra || !sameSaid(line.after, { off: isOff })) throw newer();
            if (!off && (await extras.inStore()) >= EXTRAS_MAX) throw new GameError(w.store.full);
            await extras.setOff(extra.id, off ? now() : null);
            return { atOnce: true };
          }
          if (!sameSaid(line.after, said)) throw newer();
          const { name, says, priceCents, kind, lastDay = null } = before,
            back = { name, says, priceCents, kind, lastDay: lastDay ? new Date(lastDay) : null };
          if (lastDay && lastDay < chicagoDayOf(clock.epochMs())) throw new GameError(w.wrong.lastDay);
          if (!draft) {
            // Words that never got past a person can't come back without one.
            if (undoneAtOnce(line, true)) {
              await extras.putBack(extra!.id, back);
              return { atOnce: true };
            }
            const { id: extraId, code, pictureKey, version } = extra!;
            await extras.addDraft({ extraId, version, code, pictureKey, ...back, kind: kind! });
            return { atOnce: false };
          }
          if (extra && sameSaid(before, saidOf(extra))) {
            await extras.dropDraft(draft.id);
            return { atOnce: true };
          }
          await extras.saveDraft(draft.id, back);
          return { atOnce: false };
        },
        id,
      ),
  };
}
