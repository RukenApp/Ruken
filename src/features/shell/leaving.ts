// Whether the person is on their way to another page. Safari drops this page's requests as soon as that starts, and Kit
// answers a dropped request by loading this page again, which would bring the person back.
import { WAIT_BUDGET_MS, realClock, type Clock } from "../../lib/machines/budget.ts";

/** Answers true from the moment the page starts to go. A download starts the same way and the page stays, so it ends with the wait budget. */
export function watchLeaving(page: EventTarget, clock: Clock = realClock): () => boolean {
  let timer: unknown;
  page.addEventListener("beforeunload", () => {
    clock.clearTimeout(timer);
    timer = clock.setTimeout(() => (timer = undefined), WAIT_BUDGET_MS);
  });
  return () => timer !== undefined;
}
