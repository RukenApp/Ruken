import { systemClock, type Clock } from "../../lib/clock.ts";
import { mostOf } from "../../lib/server/ai-cost.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { TranslationAsk } from "../../lib/server/translator.ts";
import { asked, inAsked } from "../../lib/words/asked.ts";
import { pickChangesWords } from "../../lib/words/changes/index.ts";
import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
import { pickHistoryWords } from "../../lib/words/history/index.ts";
import { GameError, noteIn, text, whyBack, type MakerGame } from "../games/games.ts";
import { reportsOpen } from "../kit/kit.ts";
import { setAside } from "../record/record.ts";
import { storePaymentsOf } from "../store/store.ts";
import {
  linesOf,
  pairsOf,
  sameWords,
  sourcesOf,
  startFrom,
  withLine,
  type DraftLine,
  type MyLine,
  type Part,
  type Source,
} from "./lines.ts";
import { englishName, isLanguage, nativeName } from "./names.ts";
import {
  changingLanguages,
  fillLanguage,
  languagesFor,
  mayAskAi,
  type KeptLanguage,
  type LanguageStore,
} from "./repository.ts";
import type { MyLanguage } from "./view.ts";

const w = inAsked(language => pickLanguagesWords(language).wrong),
  changesWords = inAsked(language => pickChangesWords(language).wrong);
/** Our AI has this long, and a vendor gives up a little sooner, so it says itself what it cost. Whoever waits for it sees that it didn't answer after twice that. */
const AI_MS = 25_000,
  AI_LATE_MS = 60_000;
const missing = () => new GameError(w.missing, 404);
const nameOf = (person: { name: string; makerPage: { name: string } | null } | null) =>
  person && (person.makerPage?.name ?? person.name);

/** What may have more than one line, as in English. */
const LONG = new Set<Part>(["about", "update", "extra_says"]);
/** A line as it is kept. Broken letters are refused, and so are control characters, except a new line in what may have one. */
function written(value: unknown, { part, most }: Pick<MyLine, "part" | "most">) {
  const plain = text(value).replaceAll("\r\n", "\n").trim(),
    said = LONG.has(part) ? plain : plain.replace(/\s+/g, " ");
  if (!said || !said.isWellFormed() || /[^\P{Cc}\n]/u.test(said)) throw new GameError(w.words);
  if ([...said].length > most) throw new GameError(w.long(most));
  return said;
}

/** A language as its maker sees it: what they are working on, else what players read. */
function view({ id, code, live, draft }: KeptLanguage, sources: readonly Source[], now: number): MyLanguage {
  const lines = linesOf(sources, live ?? [], draft?.lines ?? null),
    asked = draft?.askedAiAt ?? null,
    ask = draft?.ownerAsk;
  const translating = !!asked && now - +asked < AI_LATE_MS;
  return {
    id,
    code,
    name: nativeName(code),
    live: !!live,
    state: draft ? draft.state : "live",
    translating,
    aiFailed: !!draft?.aiFailed || (!!asked && !translating),
    lines,
    seen: draft?.updatedAt.toISOString() ?? null,
    ask: ask
      ? { by: nameOf(ask.by), back: ask.words === null ? null : { by: nameOf(ask.back), words: noteIn(ask.words) } }
      : null,
  };
}

/**
 * Everything a maker does to the languages of their game's page. `owner` is their own game, and every change looks again under its lock.
 * Our AI writes only what nobody wrote, after the answer, and nothing it wrote goes for a check before the maker looked at it.
 */
export function makingLanguages(
  owner: MakerGame,
  root: Pick<AppRoot, "auth" | "translator" | "runInBackground">,
  clock: Clock = systemClock,
) {
  const edits = !!owner.hand?.edits,
    now = () => new Date(clock.epochMs()),
    { translator } = root,
    ai = translator.name !== "off";
  const shown = { awards: reportsOpen(root), sells: storePaymentsOf(root).name !== "off" };
  const change = <T>(work: (kept: LanguageStore) => Promise<T>) => changingLanguages(owner, shown, work);
  /** What Ruken checks is what an Owner said yes to, so someone who can edit leaves it alone until then. */
  const notWaiting = (draft: KeptLanguage["draft"]) => {
    if (edits && draft?.state === "waiting") throw new GameError(changesWords.checking, 409);
  };
  const forOwner = () => {
    if (edits) throw new GameError(changesWords.owner, 403);
  };

  async function found(kept: LanguageStore, code: string) {
    const all = await kept.all(),
      row = all.rows.find(one => one.code === code);
    if (!row) throw missing();
    return { ...all, row, sources: sourcesOf(all.text) };
  }
  /** One language as it is after what `work` did to it. Null when nothing is left of it. */
  const one = async (kept: LanguageStore, code: string) => {
    const { rows, text: says } = await kept.all(),
      row = rows.find(each => each.code === code);
    return row ? view(row, sourcesOf(says), clock.epochMs()) : null;
  };

  /** What our AI answers, or null when it broke or took too long. */
  async function answerTo(asks: TranslationAsk) {
    let late: ReturnType<typeof setTimeout> | undefined;
    const slow = new Promise<null>(resolve => {
      late = setTimeout(resolve, AI_MS, null);
    });
    return Promise.race([translator.translate(asks), slow])
      .catch(() => null)
      .finally(() => clearTimeout(late));
  }
  /** Asks for the lines nobody wrote, once whoever pressed has their answer. A line the maker wrote meanwhile stays theirs. */
  function ask(id: string, code: string, askedAt: Date, lines: MyLine[]) {
    const wanted = lines.filter(({ to }) => to === null);
    root.runInBackground(async () => {
      const asks = {
          code,
          language: englishName(code),
          game: owner.name,
          lines: wanted.map(({ from, part, most }) => ({ from, part, most })),
        },
        hold =
          translator.name === "vendor"
            ? await setAside({ lane: "languages", micros: mostOf(translator, asks), at: now() })
            : null;
      // Nothing is left of the month's money, so nobody is asked and the maker writes it.
      const answer = typeof hold === "string" ? null : await answerTo(asks);
      const paid = hold && typeof hold !== "string" ? { hold, costMicros: answer?.costMicros ?? hold.micros } : null;
      const said = answer?.got === "said" ? answer.lines : [];
      await fillLanguage(owner.id, id, askedAt, now(), paid, before => {
        const filled = wanted.reduce<DraftLine[]>((all, line, at) => {
          const { from } = line,
            to = all.some(each => each.from === from && each.to !== null) ? null : usable(said[at], line);
          return to === null ? all : withLine(all, { from, to, by: "ai", seen: false });
        }, before);
        return {
          lines: filled,
          failed: wanted.some(({ from }) => !filled.some(line => line.from === from && line.to !== null)),
        };
      });
    });
  }
  /** What our AI answered, held to the same rules as a maker's own words. */
  function usable(value: unknown, line: MyLine) {
    try {
      return written(value, line);
    } catch {
      return null;
    }
  }
  const busy = (at: Date | null | undefined) => !!at && clock.epochMs() - +at < AI_LATE_MS;
  /** Says that our AI is at work on a language, unless it already is or has nothing to write. The answer is what to ask it. */
  async function start(kept: LanguageStore, code: string) {
    const { row, sources } = await found(kept, code),
      lines = linesOf(sources, row.live ?? [], row.draft?.lines ?? null);
    if (busy(row.draft?.askedAiAt) || lines.every(({ to }) => to !== null)) return null;
    const id = row.draft?.id ?? (await kept.add(code, startFrom(row.live!), row.id)),
      askedAt = now();
    await kept.asking(id, askedAt);
    return () => ask(id, code, askedAt, lines);
  }
  /** Whether there is something to ask our AI about this language now, so a press that will be refused doesn't count as an ask. */
  async function hasWork(code: string, added: boolean) {
    if (owner.state === "taken_off" || owner.state === "taken_down") return false;
    const { rows, text: says } = await languagesFor(owner.id, shown),
      row = rows.find(one => one.code === code);
    return (
      added === !row &&
      !busy(row?.draft?.askedAiAt) &&
      linesOf(sourcesOf(says), row?.live ?? [], row?.draft?.lines ?? null).some(({ to }) => to === null)
    );
  }
  /**
   * Runs a change and then asks our AI, so it never answers before the change is kept. Once it was asked as often as it may be today, a
   * language that is being `added` still comes, for the maker to write.
   */
  async function andAsk(work: (kept: LanguageStore) => Promise<void>, code: string, added: boolean) {
    const wants = ai && (await hasWork(code, added)),
      may = wants && (await mayAskAi(owner.id, clock));
    if (wants && !may && !added) throw new GameError(w.often, 429);
    const { go, view: after } = await change(async kept => {
      await work(kept);
      const go = may ? await start(kept, code) : null;
      return { go, view: await one(kept, code) };
    });
    go?.();
    return after!;
  }

  return {
    /** Whether our AI writes the first try. Where it doesn't, the maker writes each line. */
    ai,
    async list(): Promise<MyLanguage[]> {
      const { rows, text: says } = await languagesFor(owner.id, shown),
        sources = sourcesOf(says);
      return rows.map(row => view(row, sources, clock.epochMs()));
    },
    add(code: unknown) {
      if (!isLanguage(code)) throw new GameError(w.pick);
      return andAsk(
        async kept => {
          const { rows, text: says } = await kept.all();
          if (rows.some(row => row.code === code)) throw new GameError(w.twice(nativeName(code)), 409);
          if (!sourcesOf(says).length) throw new GameError(w.nothing, 409);
          await kept.add(code, []);
        },
        code,
        true,
      );
    },
    /** Our AI writes every line that has no words yet, in a language that is here already. */
    translate(code: string) {
      if (!ai) throw new GameError(w.noAi, 409);
      return andAsk(
        async kept => {
          notWaiting((await found(kept, code)).row.draft);
        },
        code,
        false,
      );
    },
    /**
     * One line as the maker says it, or with no words of their own the one that is there, looked at and right. `from` is the English they
     * looked at. English that changed since is another line, so it is refused.
     */
    say: (code: string, input: Record<string, unknown>) =>
      change(async kept => {
        const { row, sources, said } = await found(kept, code),
          { from, to, ...other } = input,
          line = linesOf(sources, row.live ?? [], row.draft?.lines ?? null).find(each => each.from === from);
        if (Object.keys(other).length || typeof from !== "string") throw new GameError(w.words);
        notWaiting(row.draft);
        if (!line) throw new GameError(w.changed, 409);
        if (to === undefined && line.to === null) throw new GameError(w.empty);
        const words = to === undefined ? line.to! : written(to, line);
        const next: DraftLine = { from, to: words, by: words === line.to ? line.by : "maker", seen: true };
        // Nothing is new in it, so one that waits goes on waiting.
        if (line.seen && next.to === line.to) return (await one(kept, code))!;
        const before = row.draft?.lines ?? startFrom(row.live!),
          lines = withLine(before, next);
        if (
          row.live &&
          sameWords(
            lines.filter(each => said.has(each.from)),
            row.live.filter(each => said.has(each.from)),
          )
        ) {
          if (row.draft) await kept.drop(row.draft.id);
        } else if (row.draft) await kept.save(row.draft.id, lines);
        else await kept.add(code, lines, row.id);
        return (await one(kept, code))!;
      }),
    /**
     * Sends it for a check once every line was looked at. `seen` is the version the page or the terminal showed: what someone changed since isn't sent unread.
     * From someone who can edit it goes to an Owner first, who sends it.
     */
    send: (code: string, seen?: unknown) =>
      change(async kept => {
        const {
          row: { draft },
          sources,
          said,
        } = await found(kept, code);
        if (!draft) throw new GameError(w.nothingToSend, 409);
        if (seen !== undefined && seen !== draft.updatedAt.toISOString()) throw new GameError(w.changed, 409);
        // Nothing says who on a studio's team wrote it, so an Owner's send always says what they read.
        if (seen === undefined && owner.hand && !owner.hand.own && !edits) throw new GameError(changesWords.award, 409);
        if (draft.state !== "waiting") {
          const left = linesOf(sources, [], draft.lines).filter(line => !line.seen || line.to === null).length;
          if (left) throw new GameError(w.left(left), 409);
          if (!(await kept.canPlay())) throw new GameError(w.notSent, 409);
          // What it no longer says goes, so a person checks what players will read and nothing more.
          const lines = pairsOf(draft.lines, said).map(pair => draft.lines.find(line => line.from === pair.from)!);
          if (edits && owner.hand!.own) throw new GameError(pickHistoryWords(asked()).wrong.sendYourself, 403);
          if (edits) await kept.askOwner(draft.id, owner.hand!.personId, now());
          else await kept.send(draft.id, lines, now());
        }
        return (await one(kept, code))!;
      }),
    /** An Owner sends it back to whoever asked, with why. */
    sendBackAsk: (code: string, words: unknown) =>
      change(async kept => {
        forOwner();
        const {
            row: { draft },
          } = await found(kept, code),
          why = await whyBack(words, owner.makerUserId);
        if (!draft || !(await kept.sendBackAsk(draft.id, why, owner.hand?.personId, now())))
          throw new GameError(changesWords.gone, 409);
        return (await one(kept, code))!;
      }),
    /** Deletes what the maker is working on: a new language, or the change to one that players read, which stays as it is. */
    remove: (code: string) =>
      change(async kept => {
        const {
          row: { draft },
        } = await found(kept, code);
        if (!draft) throw new GameError(w.onlyTakeOff, 409);
        notWaiting(draft);
        await kept.drop(draft.id);
      }),
    /** Players read English again at once. What was written stays, so it can go back after a check. */
    takeOff: (code: string) =>
      change(async kept => {
        forOwner();
        const { row } = await found(kept, code);
        if (!row.live) throw new GameError(w.notOn, 409);
        await kept.takeOff(row);
        return (await one(kept, code))!;
      }),
  };
}
