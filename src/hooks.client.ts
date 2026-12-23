// The browser's hooks: an error SvelteKit catches while a page loads goes to Sentry, only once "Finds what breaks"
// is on (src/features/shell/telemetry.ts starts it from the consent record).
import type { HandleClientError } from "@sveltejs/kit/hooks";
import { watchLeaving } from "./features/shell/leaving.ts";
import { reportError } from "./features/shell/telemetry.ts";

const leaving = watchLeaving(window);

export const handleError: HandleClientError = ({ error }) => {
  // Kit waits for this answer before it loads the page again, so none means the person gets where they were going.
  if (leaving()) return new Promise(() => {});
  reportError(error);
};
