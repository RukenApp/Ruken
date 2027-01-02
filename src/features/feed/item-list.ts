import type { FeedPage } from "./service.ts";

export type ListedItem<T extends { id: string; key?: string }> = T & { entryKey: string };

export function emptyList<T extends { id: string; key?: string }>() {
  return {
    items: [] as ListedItem<T>[],
    next: null as string | null,
    empty: 0,
    end: false,
    seenKeys: new Set<string>(),
    counts: new Map<string, number>(),
  };
}

export function append<T extends { id: string; key?: string }>(
  list: ReturnType<typeof emptyList<T>>,
  page: { clips: T[]; next: string | null; caughtUp?: string },
) {
  if (list.end) return list;
  const seenKeys = new Set(list.seenKeys);
  const counts = new Map(list.counts);
  const added: ListedItem<T>[] = [];
  let lastId = list.items.at(-1)?.id;
  const firstId = lastId ?? page.clips[0]?.id;
  const hasOtherId = counts.size > 1 || page.clips.some(item => item.id !== firstId);
  for (const item of page.clips) {
    if (item.key !== undefined) {
      if (seenKeys.has(item.key)) continue;
      seenKeys.add(item.key);
    } else if (counts.has(item.id)) continue;
    if (hasOtherId && item.id === lastId) continue;

    const count = (counts.get(item.id) ?? 0) + 1;
    counts.set(item.id, count);
    const entryKey = count === 1 ? item.id : `${item.id}#${count}`;
    added.push({ ...item, entryKey });
    lastId = item.id;
  }
  const empty = added.length ? 0 : list.empty + 1;
  return {
    items: list.items.concat(added),
    next: page.next,
    empty,
    end: page.next === null || empty >= 3,
    seenKeys,
    counts,
  };
}

/** The list as it was left, for Back: every place stays where it was, also where hiding a game left the same clip twice in a row. */
export function restored<T extends { id: string; key?: string }>(
  saved: readonly T[],
  { next, end }: { next: string | null; end: boolean },
) {
  const list = { ...emptyList<T>(), next, end };
  for (const item of saved) {
    const count = (list.counts.get(item.id) ?? 0) + 1;
    list.counts.set(item.id, count);
    if (item.key !== undefined) list.seenKeys.add(item.key);
    list.items.push({ ...item, entryKey: count === 1 ? item.id : `${item.id}#${count}` });
  }
  return list;
}

/**
 * The feed never ends. When no page is left to ask for, the clips in `shown` come again, each once, without asking the server.
 * A round doesn't start with the clip that was just seen, unless that is the only one.
 */
export function goRound<T extends { id: string; key?: string }>(
  list: ReturnType<typeof emptyList<T>>,
  shown: readonly ListedItem<T>[],
) {
  const round = [...new Map(shown.map(item => [item.id, item])).values()];
  if (!round.length) return list;
  if (round.length > 1 && round[0]!.id === shown.at(-1)!.id) round.push(round.shift()!);
  const again = round.map(item => {
    const entryKey = `${item.id}#${list.items.filter(({ id }) => id === item.id).length + 1}`;
    return { ...item, entryKey, key: "again~" + entryKey };
  });
  return { ...list, items: list.items.concat(again) };
}

export interface FirstPage {
  first?: FeedPage | null;
}
