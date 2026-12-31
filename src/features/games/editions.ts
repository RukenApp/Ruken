import { offNow } from "../../lib/hidden.ts";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { inAsked } from "../../lib/words/asked.ts";
import { pickEditionWords } from "../../lib/words/editions/index.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { contentFrom } from "./content.ts";
import { GameError, slugOf, SLUG_MAX, text } from "./fields.ts";
import { mergedAnswers } from "./held.ts";
import { forOwner, ownGameOr404 } from "./own-game.ts";
import type { MakerGame } from "./ports.ts";
import { editionRows, editionStore, gamesRepository, type EditionRow, type StillOpen } from "./repository.ts";

// The versions of a game that players pick from, beside the one for everyone (owner, 2026-12-11). Players read "version". Here one is
// an edition, as a version of the game's own files has that name already (versions.ts).

const w = inAsked(pickEditionWords),
  { pick: english } = pickEditionWords("en");
const questions = inAsked(language => pickMakerWords(language).questions),
  content = inAsked(language => pickMakerWords(language).content);
export const EDITIONS_MAX = 20;
/** Addresses in Studio that aren't a version's. */
const TAKEN = ["add", "new"];

/** One line that a maker typed. */
function line(value: unknown, most: number, problem: string) {
  const said = text(value).trim().replace(/\s+/g, " ");
  if (!said || [...said].length > most || !said.isWellFormed() || /\p{Cc}/u.test(said)) throw new GameError(problem);
  return said;
}
function nameFrom(value: unknown, others: readonly Pick<EditionRow, "name">[]) {
  const name = line(value, 40, w.wrong.name),
    same = name.toLowerCase();
  if ((name.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 3) throw new GameError(w.wrong.name);
  if (
    [w.pick.everyone, w.pick.usual, english.everyone, english.usual, ...others.map(one => one.name)].some(
      other => other.toLowerCase() === same,
    )
  )
    throw new GameError(w.wrong.same, 409);
  return name;
}

/** An answer as text to compare. The database gives the topics back in an order of its own. */
const written = (value: unknown) =>
  JSON.stringify(value instanceof Object ? Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)) : value);

/** What its address and the terminal call it, made from its name. */
function codeFor(name: string, rows: readonly Pick<EditionRow, "code">[]) {
  const stem = (slugOf(name) ?? "version").slice(0, SLUG_MAX - 3).replace(/-$/, ""),
    used = new Set([...TAKEN, ...rows.map(({ code }) => code)]);
  return [stem, ...Array.from({ length: used.size }, (_, i) => `${stem}-${i + 2}`)].find(code => !used.has(code))!;
}

/** Whether its maker has something in it that players don't. */
export const isNewer = ({ livePullId, liveAt, changedAt }: Pick<EditionRow, "livePullId" | "liveAt" | "changedAt">) =>
  !livePullId || changedAt > liveAt!;
/** What stands between a version and a check, in the order it is asked. Nothing when it can go. */
export const missingIn = (
  row: Pick<EditionRow, "newPullId" | "livePullId" | "ageRating">,
  game: Pick<MakerGame, "state">,
) => [
  ...((row.newPullId ?? row.livePullId) ? [] : ["files" as const]),
  ...(row.ageRating ? [] : ["ages" as const]),
  ...(game.state === "live" ? [] : ["live" as const]),
];

/** The websites a game uses, by its maker's newest answer. */
const sitesOf = (game: MakerGame) => ({ ...game, ...mergedAnswers(game) }).connectHosts;

export function editionsOf(owner: MakerGame, clock: Clock = systemClock) {
  /** With the game held, and only for an Owner: a version has files. */
  const own = <T>(
    work: (
      store: ReturnType<typeof editionStore>,
      game: MakerGame,
      rows: EditionRow[],
      tx: Parameters<StillOpen>[0],
    ) => Promise<T>,
  ) => {
    forOwner(owner);
    return gamesRepository(undefined, undefined, owner.hand).locked(
      owner.slug,
      owner.makerUserId,
      async (games, tx) => {
        const game = await ownGameOr404(games, owner.slug, owner.makerUserId);
        if (game.state === "taken_down") throw new GameError(questions.locked);
        const store = editionStore(tx, game.id);
        return work(store, game, await store.rows(), tx);
      },
    );
  };
  const byCode = (rows: EditionRow[], code: string) => {
    const row = rows.find(one => one.code === code);
    if (!row) throw new GameError(w.wrong.missing, 404);
    return row;
  };
  const at = (row?: EditionRow) => new Date(Math.max(clock.epochMs(), Number(row?.changedAt ?? 0) + 1));
  const grown = (game: MakerGame) => isAdultOn(game.adultOn, clock);
  return {
    list: () => editionRows(owner.id),
    async get(code: string) {
      return byCode(await editionRows(owner.id), code);
    },
    /** Whether its maker may have a version for grown-ups. */
    mayBeAdults: grown(owner) && !offNow("adults"),
    add: (input: Record<string, unknown>) =>
      own(async (store, game, rows) => {
        if (rows.length >= EDITIONS_MAX) throw new GameError(w.wrong.many);
        const name = nameFrom(input.name, rows),
          said = line(input.line, 60, w.wrong.line),
          { adults } = input;
        if (typeof adults !== "boolean") throw new GameError(w.wrong.who);
        if (adults && !grown(game)) throw new GameError(w.wrong.adult);
        if (adults && offNow("adults")) throw new GameError(content.notNow);
        const code = codeFor(name, rows);
        await store.add({ code, name, line: said, adults }, at());
        return { code };
      }),
    /** Changes what its maker said about one. Players keep what they have, and one that waited for a check is sent again. */
    change: (code: string, input: Record<string, unknown>) =>
      own(async (store, _, rows) => {
        const row = byCode(rows, code),
          { name, line: said, content: answers, note, ...other } = input;
        if (!Object.keys(input).length || Object.keys(other).length) throw new GameError(w.wrong.invalid);
        const rated = answers === undefined ? {} : contentFrom(answers, note ?? "");
        if ("ageRating" in rated && (rated.ageRating === "age_18") !== row.adults)
          throw new GameError(row.adults ? w.wrong.young : w.wrong.old, 400, "ages");
        const next = {
          ...(name !== undefined && {
            name: nameFrom(
              name,
              rows.filter(one => one !== row),
            ),
          }),
          ...(said !== undefined && { line: line(said, 60, w.wrong.line) }),
          ...rated,
        };
        if (Object.entries(next).every(([part, value]) => written(value) === written(row[part as keyof EditionRow])))
          return;
        await store.save(row.id, { ...next, state: "draft", sentAt: null, changedAt: at(row) });
      }),
    /** Sends one to a person, once the game itself is out and it is whole. `stillOpen` says whether anything can be sent now. */
    send: (code: string, stillOpen: StillOpen) =>
      own(async (store, game, rows, tx) => {
        const row = byCode(rows, code),
          [missing] = missingIn(row, game);
        if (row.state === "waiting") return;
        if (missing) throw new GameError(w.wrong[missing], 400, missing);
        if (!isNewer(row)) throw new GameError(w.wrong.nothing);
        const { ageRating } = contentFrom(row.contentAnswers, row.contentNote ?? "");
        if (row.adults && !grown(game)) throw new GameError(content.adult);
        if (row.adults && offNow("adults")) throw new GameError(content.notNow);
        if (ageRating !== row.ageRating) throw new GameError(w.wrong.ages, 400, "ages");
        // Which websites files may use is fixed as they come, so what a person checks is what runs.
        if (row.newPull && row.newPull.connectHosts.join() !== sitesOf(game).join())
          throw new GameError(w.wrong.sites, 400, "files");
        await stillOpen(tx);
        await store.save(row.id, { state: "waiting", version: { increment: 1 }, sentAt: new Date(clock.epochMs()) });
      }),
    /** Throws one away for good, and answers the folders of its files, which can go. */
    throwAway: (code: string) => own((store, game, rows) => store.drop(byCode(rows, code).id, game.publicId, at())),
  };
}
