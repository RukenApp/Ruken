import { notBuilt } from "./not-built.ts";
import type { PlacedPost, PostCard } from "./ports.ts";

/** Which post goes after which clip on a page of the feed: section 5.1 of the Slice 10a spec. The same seed and games give the same. Unit B4. */
export const postsForPage: (seed: string, games: readonly string[], waiting: readonly PostCard[]) => PlacedPost[] = notBuilt;
