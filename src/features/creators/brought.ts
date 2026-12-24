import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { apartOf } from "../people/people.ts";
import { gate, SINCE } from "./gates.ts";
import { addBrought } from "./store/brought.ts";
import { seenPosts } from "./store/posts.ts";

/** What an id of ours looks like. The rest of what an address can say never reaches the database. */
const POST = /^[a-z][a-z0-9]{23}$/;

/**
 * Keeps which post brought somebody to a game they had never opened: section 7.2 of the Slice 10a spec. `session` is the play that just started,
 * and says who plays what. It counts only when they can see the post as anyone can. The play page asks it once the game is on its way, so it
 * can't stop or slow a play. Whether they shared the studio's money is asked at the final, by money. Unit C4.
 */
export async function broughtBy(root: Pick<AppRoot, "auth">, { userId, ageBand, isStaff }: Pick<Viewer, "userId" | "ageBand" | "isStaff">, postId: string, session: string, clock = systemClock): Promise<void> {
  if (!gate(root, "brings", undefined, SINCE, clock) || isStaff || !POST.test(postId)) return;
  const seen = (await seenPosts(root, { userId, ageBand, apart: await apartOf(userId) }, [postId], clock)).get(postId);
  // Its creator sees it as its creator.
  if (seen?.as === "anyone") await addBrought(userId, postId, session);
}
