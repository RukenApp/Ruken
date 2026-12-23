export function gameSlugOfNext(next?: string | null): string | null {
  return /^\/(?:play|g)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/store)?\/?(?:[?#].*)?$/.exec(next ?? "")?.[1] ?? null;
}

export function backFromPaywall(next?: string | null): string {
  const slug = gameSlugOfNext(next);
  return slug ? "/g/" + slug : "/feed";
}

/** Someone who came to join from an extra they were buying goes straight back to it, with no page in between. */
export const isBuying = (next: string) => /^\/g\/[a-z0-9-]+\/store\?buy=/.test(next);
