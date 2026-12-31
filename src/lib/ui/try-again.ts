/**
 * Try again for code that didn't come. A page that was open while Ruken was updated asks for a file that isn't there any more, so
 * the new page is opened instead, which has its own. Not with a game on the page, which would be lost.
 */
export async function tryAgain(ask: () => void) {
  if (document.querySelector("iframe")) return ask();
  // Kit's state must not come with the frame's file (vite.config.ts), which the browser reads before Kit knows its own version:
  // it would take every version for a new one.
  const newer = await import("$app/state").then(({ updated }) => updated.check()).catch(() => false);
  if (newer) location.reload();
  else ask();
}
