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
  const hasOtherId = counts.size > 1 || page.clips.some((item) => item.id !== firstId);
  for (const item of page.clips) {
    if (page.caughtUp !== undefined && item.key === page.caughtUp) break;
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
    end: page.next === null || page.caughtUp !== undefined || empty >= 3,
    seenKeys,
    counts,
  };
}

export interface FirstPage {
  first?: FeedPage | null;
}
