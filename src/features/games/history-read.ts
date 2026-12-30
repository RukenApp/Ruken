// A maker's history as its team reads it: every change to their games, the newest first, with who joined the team between them.
import { historyRows } from "./repository.ts";
import { systemClock } from "../../lib/clock.ts";
import { isAdultOn } from "../accounts/accounts.ts";
import { hasUndo, undoneAtOnce } from "./history.ts";
import type { Actor, ChangeKind, HistoryList } from "./history-rows.ts";
import { lookIn } from "./look.ts";
import type { Hand, State } from "./ports.ts";

export const HISTORY_PAGE = 40;

type Who = {
  id: string;
  name: string;
  adultOn: Date | null;
  makerPage: { name: string; photoKey: string | null; listed: boolean } | null;
} | null;
const actor = (person: Who, me: string): Actor | null =>
  person && {
    name: person.makerPage?.name ?? person.name,
    me: person.id === me,
    // Only a grown-up's photo is shown, and only while their page is up.
    photo:
      person.makerPage?.listed && person.makerPage.photoKey && isAdultOn(person.adultOn, systemClock)
        ? "/media/" + person.makerPage.photoKey
        : null,
  };

/** A page's look as colours and a font, so a reader's page needs none of the sets. */
const shown = (what: ChangeKind, value: unknown) => (what === "page_look" ? lookIn(value) : value);

/** `me` is who reads it, and an Owner of `makerId` can undo. `game` keeps to one game, and `before` goes on after that line. */
export async function historyOf(
  makerId: string,
  { personId: me, edits }: Pick<Hand, "personId" | "edits">,
  { game, before }: { game?: string; before?: number } = {},
): Promise<HistoryList> {
  const { rows, more, newest, last, joined } = await historyRows(makerId, HISTORY_PAGE, {
    game,
    before,
    undoes: !edits,
  });
  return {
    more,
    // Whoever started the studio was there from its first moment.
    joined: joined
      .filter(({ joinedAt, studio }) => +joinedAt > +studio.startedAt)
      .map(({ joinedAt, role, edits, user }) => ({
        at: joinedAt,
        by: actor(user, me)!,
        role: role === "owner" ? role : edits ? "edit" : "numbers",
      })),
    rows: rows.map(row => {
      const live = (row.game.state as State) === "live",
        can =
          !edits &&
          row.game.state !== "taken_down" &&
          row.game.state !== "thrown_away" &&
          newest.has(row.id) &&
          hasUndo(row);
      const put = ({ what, before, after }: { what: ChangeKind; before: unknown; after: unknown }) => ({
        what,
        before: shown(what, before),
        after: shown(what, after),
      });
      return {
        id: row.id,
        at: row.at,
        helper: row.helper,
        subject: row.subject,
        subjectId: row.subjectId,
        checked: row.checked,
        undone: !!row.undoneAt,
        isUndo: row.isUndo,
        ...put(row),
        by: actor(row.by, me),
        okBy: row.okBy?.id === row.by?.id && !row.helper ? null : actor(row.okBy, me),
        game: { slug: row.game.slug, name: row.game.name, there: row.game.state !== "thrown_away" },
        waits: row.what === "clips" || row.what === "pictures" ? null : !row.outAt && last.has(row.id),
        undid: row.undoes && {
          ...put(row.undoes),
          subject: row.undoes.subject,
          helper: row.undoes.helper,
          by: actor(row.undoes.by, me),
        },
        undo: !can
          ? null
          : !row.outAt && live
            ? "unsent"
            : undoneAtOnce(row, live) || (row.what === "extra" && isOff(row.after))
              ? "now"
              : live
                ? "check"
                : "unsent",
      };
    }),
  };
}
const isOff = (value: unknown) => !!value && typeof value === "object" && "off" in value;
