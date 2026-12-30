import { systemClock, type Clock } from "../../lib/clock.ts";
import type { NoticeKind } from "./states.ts";
import { noticesFor } from "./store/notices.ts";

/** One line of a creator's inbox. `why` is what it said then: a post can get another reason since. */
export interface CreatorNews {
  id: string;
  kind: NoticeKind;
  why: string | null;
  post: string | null;
  game: { slug: string; name: string } | null;
  at: Date;
}
/** What a creator was told about their posts and channels in the last 90 days, the newest first. `post` is null once they deleted it. B5 shows it. */
export const noticesOf = (userId: string, clock: Clock = systemClock): Promise<CreatorNews[]> =>
  noticesFor(userId, new Date(clock.epochMs()));
