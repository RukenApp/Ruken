import type { FeedPage } from "./service.ts";

export function emptyList<T extends { id: string; key?: string }>() {
  return { items: [] as T[], next: null as string | null, empty: 0, end: false };
}

export function append<T extends { id: string; key?: string }>(
  list: ReturnType<typeof emptyList<T>>,
  page: { clips: T[]; next: string | null; caughtUp?: string },
) {
  if (list.end) return list;
  const seen = new Set(list.items.map((item) => item.id));
  const added: T[] = [];
  for (const item of page.clips) {
    // The ranker's key marks the first already-seen game, even on a repeat.
    if (page.caughtUp !== undefined && item.key === page.caughtUp) break;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    added.push(item);
  }
  const empty = added.length ? 0 : list.empty + 1;
  return {
    items: list.items.concat(added),
    next: page.next,
    empty,
    end: page.next === null || page.caughtUp !== undefined || empty >= 3,
  };
}

export interface FirstPage {
  first?: FeedPage | null;
}
