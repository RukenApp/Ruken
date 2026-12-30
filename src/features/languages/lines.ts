// What a game says to its players, line by line, and what each line is in another language. A line is known by its English words, so words that
// change have no translation until the maker looks at them again, and players read the English ones meanwhile.

export type Part = "about" | "update_title" | "update" | "achievement" | "achievement_how" | "extra" | "extra_says";
/** The most letters each may have in English. In another language it may be half as long again. */
const MOST: Record<Part, number> = {
  about: 280,
  update_title: 60,
  update: 500,
  achievement: 40,
  achievement_how: 80,
  extra: 40,
  extra_says: 300,
};
export const mostOf = (part: Part) => MOST[part] * 1.5;

/** One thing a game says in English. */
export interface Source {
  from: string;
  part: Part;
}
/** What players read in a language: each English line, and what it is there. */
export interface Pair {
  from: string;
  to: string;
}
/** A line its maker is working on. `to` is null until it is written, and `seen` is whether they looked at it. */
export interface DraftLine {
  from: string;
  to: string | null;
  by: "ai" | "maker";
  seen: boolean;
}
/** The same as the maker's page shows it, with where it stands in the game. */
export interface MyLine extends DraftLine {
  part: Part;
  most: number;
}

/** What a game says now. How long ago something was written decides nothing here: whoever calls passes only what gets translated. */
export interface GameText {
  about: string | null;
  updates: readonly { title: string; body: string }[];
  achievements: readonly { title: string; description: string }[];
  extras: readonly { name: string; says: string }[];
}

/** Each line once, in the order a player meets it. The same words are the same line wherever they stand. */
export function sourcesOf({ about, updates, achievements, extras }: GameText): Source[] {
  const all: Source[] = [
    { from: about ?? "", part: "about" },
    ...updates.flatMap(({ title, body }): Source[] => [
      { from: title, part: "update_title" },
      { from: body, part: "update" },
    ]),
    ...achievements.flatMap(({ title, description }): Source[] => [
      { from: title, part: "achievement" },
      { from: description, part: "achievement_how" },
    ]),
    ...extras.flatMap(({ name, says }): Source[] => [
      { from: name, part: "extra" },
      { from: says, part: "extra_says" },
    ]),
  ];
  const seen = new Set<string>();
  return all.filter(({ from }) => from.trim() && !seen.has(from) && seen.add(from));
}

/** Every line a maker has to look at in one language: what they are working on, else what players read, else nothing yet. */
export function linesOf(
  sources: readonly Source[],
  live: readonly Pair[],
  draft: readonly DraftLine[] | null,
): MyLine[] {
  const working = new Map(draft?.map(line => [line.from, line])),
    out = new Map(live.map(({ from, to }) => [from, to]));
  return sources.map(({ from, part }) => ({
    ...(working.get(from) ?? {
      from,
      to: draft ? null : (out.get(from) ?? null),
      by: "maker" as const,
      seen: !draft && out.has(from),
    }),
    part,
    most: mostOf(part),
  }));
}

/** Where a change starts: from what players read, every line of it already looked at. */
export const startFrom = (live: readonly Pair[]): DraftLine[] =>
  live.map(({ from, to }) => ({ from, to, by: "maker", seen: true }));

/** The draft with one line written or looked at. */
export const withLine = (lines: readonly DraftLine[], line: DraftLine): DraftLine[] =>
  lines.some(({ from }) => from === line.from)
    ? lines.map(one => (one.from === line.from ? line : one))
    : [...lines, line];

/** What is sent for a check and then read by players: what its maker looked at, about words the game still says somewhere. */
export const pairsOf = (lines: readonly DraftLine[], said: ReadonlySet<string>): Pair[] =>
  lines.flatMap(({ from, to, seen }) => (to !== null && seen && said.has(from) ? [{ from, to }] : []));

/** Whether players would read the very same. The order of the lines says nothing. */
export function sameWords(lines: readonly DraftLine[], live: readonly Pair[]) {
  const written = lines.filter(({ to }) => to !== null),
    out = new Map(live.map(({ from, to }) => [from, to]));
  return written.length === live.length && written.every(({ from, to, seen }) => seen && out.get(from) === to);
}

/** What a person at Ruken looks at: each line that players don't read yet, with what they read instead. */
export const changedPairs = (lines: readonly Pair[], live: readonly Pair[]) => {
  const out = new Map(live.map(({ from, to }) => [from, to]));
  return lines.flatMap(({ from, to }) => (out.get(from) === to ? [] : [{ from, to, was: out.get(from) ?? null }]));
};
