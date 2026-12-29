// Addresses nobody new may take. Someone who had one before it joined this list keeps it.
export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  "inbox",
  "people",
  "held",
  "parent",
  "admin",
  "make",
  "me",
  "g",
  "c",
  "join",
  "i",
  "waiting",
  "sign-in",
  "sign-up",
  "sign-out",
  "forgot-password",
  "reset-password",
  "goodbye",
  "api",
  "jobs",
  "webhooks",
  "healthz",
  "legal",
  "fonts",
  "favicon",
  "icons",
  "manifest",
  "robots",
  "robots.txt",
  "sitemap.xml",
  "icon.svg",
  "icon.png",
  "icon-32.png",
  "apple-touch-icon.png",
  "favicon.ico",
  "site.webmanifest",
  "ruken",
  "about",
  "cookies",
  "help",
  "support",
  "terms",
  "privacy",
  "feed",
  "followed",
  "your-turn",
  "search",
  "play",
  "game",
  "games",
  "pay",
  "split",
  "staff",
  "team",
  "official",
  "login",
  "logout",
  "signin",
  "signup",
  "settings",
  "account",
  "www",
  "static",
  "assets",
  "media",
  "app",
  "new",
  "null",
  "undefined",
  "how-we-choose", "for-makers", "how-makers-are-paid", "makers", "news", "press", "decide", "how-we-decide",
  "out", "studio", "errors-check", "health", "p", "try",
]);

export function validHandle(handle: string): boolean {
  return handle.length >= 3 && handle.length <= 30 && /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(handle);
}

export async function suggestHandles(handle: string, free: (handle: string) => Promise<boolean>) {
  if (!validHandle(handle)) return [];
  const suggestions: string[] = [];
  for (let i = 1; suggestions.length < 3; i++) {
    const suffix = String(i);
    const candidate = handle.slice(0, 30 - suffix.length).replace(/[.-]$/, "") + suffix;
    if (candidate !== handle && !RESERVED_HANDLES.has(candidate) && await free(candidate)) suggestions.push(candidate);
  }
  return suggestions;
}
