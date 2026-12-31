// A game's history in words: who did what, what stands under it, and what a line says it was before and after.
import type { HistoryWords } from "../../../lib/words/history/index.ts";
import type { MakerWordsShape } from "../../../lib/words/maker/index.ts";
import { makeFormat } from "../../../lib/words/format.ts";
import type { WordsShape } from "../../../lib/words/shape.ts";
import { GITHUB, type Actor, type HistoryList, type HistoryRow, type Joined } from "../../games/games.browser.ts";
import { release, type Summary } from "../rooms.ts";
import { saidOf } from "../said.ts";
import { together } from "../../../lib/words/together.ts";

type Said = Record<string, unknown>;
type Change = Pick<HistoryRow, "by" | "helper" | "what" | "subject" | "before" | "after">;
const version = (value: unknown) =>
  value && typeof value === "object" && "version" in value ? "1." + String(value.version) : null;
const has = (value: unknown, key: string): value is Said => !!value && typeof value === "object" && key in value;
const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
/** Whether only its price is another. */
const onlyPrice = ({ before, after }: Change) =>
  has(before, "priceCents") &&
  has(after, "priceCents") &&
  Object.keys(after).every(key =>
    key === "priceCents" ? before[key] !== after[key] : !differs(before[key], after[key]),
  );

export function whoOf({ by, helper }: Pick<Change, "by" | "helper">, w: HistoryWords) {
  if (helper === GITHUB) return w.who.github;
  if (helper) return by?.me ? w.who.yours : by ? w.who.of(by.name) : w.who.left;
  return nameOf(by, w);
}
const nameOf = (by: Actor | null, w: HistoryWords) => (by?.me ? w.who.you : (by?.name ?? w.who.left));

/** What was changed, in few words: "Leo's About change". */
export function changeOf(change: Change, w: HistoryWords) {
  const { what, subject } = change,
    { change: c } = w.did,
    name = subject ?? "";
  const whose =
    change.helper || !change.by ? w.did.nobodys : change.by.me ? w.did.yourOwn : w.did.their(change.by.name);
  const said =
    what === "extra"
      ? (onlyPrice(change) ? c.price : c.extra)(name)
      : what === "achievement"
        ? c.award(name)
        : what === "updates"
          ? c.news(name)
          : c.part(w.parts[what as keyof typeof w.parts] ?? "");
  return together(whose, said);
}

function did(row: HistoryRow, w: HistoryWords): string {
  const { what, before, after, subject, game } = row,
    d = w.did,
    name = subject ?? "";
  if (row.undid) return d.undid("", changeOf(row.undid, w)).replace(/\s+/g, " ");
  const kind = after === null ? "gone" : before === null ? "added" : "changed";
  if (what === "updates") return d.news[kind](name);
  if (what === "extra")
    return has(after, "off")
      ? (after.off ? d.extra.off : d.extra.on)(name)
      : kind === "changed" && onlyPrice(row)
        ? d.extra.price(name)
        : d.extra[kind](name);
  if (what === "achievement") return has(after, "off") ? d.award.off(name) : d.award[kind](name);
  if (what === "sent") return d.sent(version(after), game.name);
  if (what === "used")
    return d.used(version(after)!, !has(before, "version") || Number(before.version) > Number((after as Said).version));
  if (what === "state") return d.state[after as keyof typeof d.state](game.name);
  if (what === "banner" && after === false) return d.noBanner(game.name);
  return d.part(game.name, w.parts[what]);
}
/** "Leo changed Moss Runner's About" */
export const titleOf = (row: HistoryRow, w: HistoryWords) => together(whoOf(row, w), did(row, w));
export const joinedTitle = ({ by }: Joined, w: HistoryWords) => together(nameOf(by, w), w.did.joined);

/** What stands under a line: the game when its title leaves that out, a price, who said yes and when. */
export function lineOf(
  row: HistoryRow,
  now: number,
  w: HistoryWords,
  locale: string,
  when = w.ago(now - +row.at),
) {
  const { what, before, after, game, okBy } = row,
    price =
      what === "extra" && onlyPrice(row)
        ? [before, after].map(side => priceOf((side as Said).priceCents, locale))
        : null;
  const said = [
    ["updates", "extra", "achievement", "used"].includes(what) || row.undid ? game.name : null,
    price && w.line.arrow(price[0]!, price[1]!),
    row.helper && row.helper !== GITHUB ? w.who.using(row.helper) : null,
    okBy && w.line.ok(nameOf(okBy, w)),
    row.checked && w.line.checked,
    row.waits && w.line.waits,
    when,
  ]
    .filter(Boolean)
    .join(" · ");
  return said[0]!.toUpperCase() + said.slice(1);
}
const priceOf = (cents: unknown, locale: string) =>
  typeof cents === "number" ? makeFormat({ language: locale, country: "US" }).price(cents, "USD") : "";

const EMPTY: Summary = {
  name: "",
  oneLine: "",
  about: "",
  repoFullName: "",
  hosts: "",
  copied: false,
  kind: [],
  controls: [],
  languages: [],
  playerModes: [],
  age: null,
  playsOffline: null,
  goodToKnow: [],
  serverAreas: [],
  contentNote: "",
  releasedAt: null,
  clips: 0,
  pictures: 0,
  missing: null,
};
export interface SeenRow {
  label: string;
  before: string | null;
  after: string | null;
  looks?: { before: { colours: string[]; font: string }; after: { colours: string[]; font: string } };
}
/** What the card behind See it shows: each thing that differs, as it was and as it became. Empty for a line that leads to a room instead. */
export function seenOf(
  { what, before, after }: Change,
  w: HistoryWords,
  words: WordsShape,
  maker: MakerWordsShape,
): SeenRow[] {
  const s = w.seen,
    font = (value: unknown) => maker.look.fonts[value as keyof typeof maker.look.fonts];
  if (what === "page_look") {
    const [was, is] = [before, after].map(value => {
      const look = value as { colours: string[]; font: string };
      return { colours: look.colours, font: font(look.font) };
    });
    return [{ label: s.colours, before: was!.font, after: is!.font, looks: { before: was!, after: is! } }];
  }
  if (["updates", "extra", "achievement"].includes(what)) {
    if (has(before ?? after, "off"))
      return [
        {
          label: s.game,
          ...sides(before, after, side =>
            what === "extra" ? (side.off ? s.outOfStore : s.inStore) : side.off ? s.yes : s.no,
          ),
        },
      ];
    const labels: Record<string, string> = {
      name: s.name,
      says: s.words,
      priceCents: s.price,
      lastDay: s.lastDay,
      how: s.how,
      secret: s.secret,
      title: s.name,
      body: s.update,
    };
    return Object.keys(labels)
      .filter(
        key =>
          has(before ?? after, key) &&
          (before === null || after === null
            ? (before ?? (after as Said)) && ((before ?? after) as Said)[key] !== null
            : differs((before as Said)[key], (after as Said)[key])),
      )
      .map(key => ({
        label: labels[key]!,
        ...sides(before, after, side =>
          key === "priceCents"
            ? priceOf(side[key], words.locale)
            : typeof side[key] === "boolean"
              ? side[key]
                ? s.yes
                : s.no
              : typeof side[key] === "string"
                ? side[key]
                : "",
        ),
      }));
  }
  if (!(what in w.parts) || ["banner", "clips", "pictures"].includes(what) || (what === "files" && !before && !after))
    return [];
  const summary = (value: unknown): Summary => {
    const v = (value ?? {}) as never;
    switch (what) {
      case "name":
        return { ...EMPTY, name: String(value ?? "") };
      case "one_line":
        return { ...EMPTY, oneLine: String(value ?? "") };
      case "about":
        return { ...EMPTY, about: String(value ?? "") };
      case "kind":
        return { ...EMPTY, kind: Object.values(v as Record<string, string[]>).flat() };
      case "facts":
        return { ...EMPTY, ...(v as object) };
      case "other_websites":
        return { ...EMPTY, hosts: (value as string[]).join("\n") };
      case "files":
        return {
          ...EMPTY,
          repoFullName: [(v as Said).repoFullName, (v as Said).repoBranch, (v as Said).repoFolder]
            .filter(Boolean)
            .join(" · "),
          zip: (v as Said).zipName ? { name: String((v as Said).zipName) } : null,
        };
      case "age_rating":
        return {
          ...EMPTY,
          age: (v as { ageRating: Summary["age"] }).ageRating,
          contentAnswers: (v as Said).contentAnswers,
          contentNote: String((v as Said).contentNote ?? ""),
        };
      case "release":
        return { ...EMPTY, releasedAt: value ? new Date(String(value)) : null };
      default:
        return EMPTY;
    }
  };
  const said = (value: unknown) => saidOf(summary(value), words, maker).find(([part]) => part === what)!,
    [, label, was] = said(before),
    [, , is] = said(after);
  return [{ label, before: was, after: is }];
}
const sides = (before: unknown, after: unknown, say: (side: Said) => string) => ({
  before: before === null ? null : say(before as Said),
  after: after === null ? null : say(after as Said),
});

/** Where a line leads when there is nothing to show beside each other. */
export const roomOf = ({ what, game }: HistoryRow) =>
  !game.there
    ? null
    : what === "clips" || what === "pictures"
      ? `/make/${game.slug}/clips`
      : what === "sent" || what === "used" || what === "files"
        ? `/make/${game.slug}/versions`
        : what === "banner"
          ? `/make/${game.slug}/page`
          : null;
/** "Leo · December 5, 2026 at 4:12 PM" */
export const whenOf = (row: HistoryRow, w: HistoryWords, locale: string) =>
  `${whoOf(row, w)} · ${release(row.at, locale)}`;

/** Every line of a list by when it was, the newest first, with who joined the team between them. */
export const inOrder = ({ rows, joined }: HistoryList) =>
  [
    ...rows.map(row => ({ key: `c${row.id}`, at: row.at, row, joined: null })),
    ...joined.map((joined, i) => ({ key: `j${i}${+joined.at}`, at: joined.at, row: null, joined })),
  ].sort((a, b) => +b.at - +a.at || (b.row?.id ?? 0) - (a.row?.id ?? 0));

/** The same for a terminal: each with its number, for undoing it. */
export const typedLines = (
  list: HistoryList,
  now: number,
  w: HistoryWords,
  roles: Record<Joined["role"], string>,
  locale: string,
) =>
  inOrder(list).map(({ row, joined }) =>
    row
      ? {
          id: row.id,
          title: titleOf(row, w),
          line: lineOf(row, now, w, locale) + (row.undone ? " · " + w.page.undone : ""),
          undo: !!row.undo,
        }
      : {
          id: null,
          title: joinedTitle(joined, w),
          line: roles[joined.role] + " · " + w.ago(now - +joined.at),
          undo: false,
        },
  );
