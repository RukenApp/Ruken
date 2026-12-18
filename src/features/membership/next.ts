export function gameSlugOfNext(next?: string | null): string | null {
  return /^\/(?:play|g)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?:[?#].*)?$/.exec(next ?? "")?.[1] ?? null;
}

export function backFromPaywall(next?: string | null): string {
  const slug = gameSlugOfNext(next);
  return slug ? "/g/" + slug : "/feed";
}
