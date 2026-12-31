import { pickSendWords } from "../../lib/words/sends/index.ts";
import { feedViewer, withBadges } from "./viewer.server.ts";
import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import { feedOf } from "../../features/feed/feed.ts";
import { pageAs } from "../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

// A response releases its request-scoped database connection. Return a fast page
// in the HTML, otherwise render the loader and let Kit retry on its own request.
export const load: PageServerLoad = async ({ locals, setHeaders, isDataRequest, parent }) => {
  setHeaders({ "cache-control": "no-store" });
  const pending = feedViewer(locals)
    .then(viewer => feedOf(locals.root, undefined, locals.viewer?.personId).page(null, ...viewer))
    .then(page => withBadges(page, locals))
    .catch(() => null);
  // Leave room for hydration and the round trip within the shared budget.
  const deadline = isDataRequest ? WAIT_BUDGET_MS * 0.8 : 400;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const first = await Promise.race([
    pending,
    new Promise<null | undefined>(resolve => {
      timer = setTimeout(() => resolve(isDataRequest ? null : undefined), deadline);
    }),
  ]);
  clearTimeout(timer);
  const unseenLabel = first?.unseen ? pickSendWords((await parent()).languages).yourTurn.unseenLabel : undefined;
  return { ...pageAs(locals), first, unseenLabel, fullBleed: true };
};
