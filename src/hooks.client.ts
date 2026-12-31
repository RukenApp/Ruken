// The browser's hooks: an error SvelteKit catches while a page loads goes to Sentry, only once "Finds what breaks"
// is on (src/features/shell/telemetry.ts starts it from the consent record).
import type { ClientInit, HandleClientError } from "@sveltejs/kit/hooks";
import { watchLeaving } from "./features/shell/leaving.ts";
import { reportError } from "./features/shell/telemetry.ts";

const leaving = watchLeaving(window);

/** Kit waits for this before it draws anything. A page the server wrote in another language needs that language's words
 *  here too; when they don't come, the page goes on in English. */
export const init: ClientInit = async () => {
  const { lang } = document.documentElement;
  if (lang !== "en")
    await import("./lib/words/loading.ts")
      .then(({ loadWords }) => loadWords(lang, location.pathname))
      .catch(() => {
        document.documentElement.lang = "en";
      });
};

export const handleError: HandleClientError = ({ error }) => {
  // Kit waits for this answer before it loads the page again, so none means the person gets where they were going.
  if (leaving()) return new Promise(() => {});
  reportError(error);
};
