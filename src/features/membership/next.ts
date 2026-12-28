import { playAddress, versionIn } from "../../lib/play-address.ts";

export function gameSlugOfNext(next?: string | null): string | null {
  return /^\/(?:play|g)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/store)?\/?(?:[?#].*)?$/.exec(next ?? "")?.[1] ?? null;
}

/** The address that opens the game they came to join from, with the version they picked and the post that brought them there. Null when they came from anywhere but a game to play. */
export function playOfNext(next: string): string | null {
  const [, slug, query] = /^\/play\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\?([^#]*))?(?:#.*)?$/.exec(next) ?? [];
  const said = new URLSearchParams(query);
  return slug ? playAddress(slug, { from: said.get("from"), version: versionIn(said) }) : null;
}

/** Someone who came from an extra goes back to its store. The extra's own address would only send them here again. */
export function backFromPaywall(next?: string | null): string {
  const slug = gameSlugOfNext(next);
  return !slug ? "/feed" : "/g/" + slug + (isBuying(next!) ? "/store" : "");
}

/** Someone who came to join from an extra they were buying goes straight back to it, with no page in between. */
export const isBuying = (next: string) => /^\/g\/[a-z0-9-]+\/store\?buy=/.test(next);
