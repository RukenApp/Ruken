import type { Clock } from "../../lib/clock.ts";
import { notBuilt } from "./not-built.ts";
import type { NoticeKind } from "./states.ts";

/** One line of a creator's inbox. `why` is what it said then: a post can get another reason since. */
export interface CreatorNews {
  id: string;
  kind: NoticeKind;
  why: string | null;
  post: string | null;
  game: { slug: string; name: string } | null;
  at: Date;
}
/** What a creator was told about their posts and channels, the newest first. Unit A5, and B5 shows it. */
export const noticesOf: (userId: string, clock?: Clock) => Promise<CreatorNews[]> = notBuilt;
