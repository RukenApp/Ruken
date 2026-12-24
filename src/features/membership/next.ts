export function gameSlugOfNext(next?: string | null): string | null {
  return /^\/(?:play|g)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/store)?\/?(?:[?#].*)?$/.exec(next ?? "")?.[1] ?? null;
}

/** The address itself when it opens a game to play, with all that is in it, as the post somebody came from is. */
export const playOfNext = (next: string): string | null => next.startsWith("/play/") && gameSlugOfNext(next) ? next : null;

/** Someone who came from an extra goes back to its store. The extra's own address would only send them here again. */
export function backFromPaywall(next?: string | null): string {
  const slug = gameSlugOfNext(next);
  return !slug ? "/feed" : "/g/" + slug + (isBuying(next!) ? "/store" : "");
}

/** Someone who came to join from an extra they were buying goes straight back to it, with no page in between. */
export const isBuying = (next: string) => /^\/g\/[a-z0-9-]+\/store\?buy=/.test(next);
