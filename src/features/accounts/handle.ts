// Addresses nobody new may take. Someone who had one before it joined this list keeps it.
export const RESERVED_HANDLES: ReadonlySet<string> = new Set([
  "inbox",
  "people",
  "held",
  "locked",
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
  "icon-192.png",
  "icon-512.png",
  "icon-maskable.png",
  "share.png",
  "apple-touch-icon.png",
  "favicon.ico",
  "site.webmanifest",
  "ruken",
  "about",
  "cookies",
  "help",
  "support",
  "terms",
  "rukenstaff",
  "ruken.staff",
  "rukenteam",
  "ruken.team",
  "rukensupport",
  "ruken.support",
  "rukenhelp",
  "ruken.help",
  "rukenofficial",
  "ruken.official",
  "rukenadmin",
  "ruken.admin",
  "rukensecurity",
  "ruken.security",
  "rukenapp",
  "ruken.app",
  "moderator",
  "security",
  "admins",
  "rules",
  "privacy",
  "contact",
  "copyright",
  "accessibility",
  "stop-emails",
  "agree",
  "licenses",
  "security",
  ".well-known",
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
  "how-we-choose",
  "for-makers",
  "how-makers-are-paid",
  "makers",
  "news",
  "changelog",
  "press",
  "decide",
  "how-we-decide",
  "out",
  "studio",
  "errors-check",
  "health",
  "p",
  "try",
]);

const OURS = "staff|team|support|help|helpdesk|admin|administrator|moderator|mod|official|security|safety|billing";
const LOOKS = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "@": "a", $: "s" } as Record<string, string>;
/**
 * Whether a name reads as if Ruken itself were talking: "Ruken", "Ruken Support", "R u k e n staff" or "Admin" on its own.
 * Ruken is also a person's first name, so "Ruken Yilmaz" is theirs to use.
 */
export function posesAsRuken(name: string): boolean {
  const plain = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[01345@$]/g, mark => LOOKS[mark]!)
    .replace(/[^a-z]/g, "");
  return new RegExp(`^(the)?(ruken(app|io|games?)?(${OURS})*|(${OURS})+(at|of|for|from)?(ruken)?)$`).test(plain);
}

export function validHandle(handle: string): boolean {
  return handle.length >= 3 && handle.length <= 30 && /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(handle);
}

export async function suggestHandles(handle: string, free: (handle: string) => Promise<boolean>) {
  if (!validHandle(handle)) return [];
  const suggestions: string[] = [];
  for (let i = 1; suggestions.length < 3; i++) {
    const suffix = String(i);
    const candidate = handle.slice(0, 30 - suffix.length).replace(/[.-]$/, "") + suffix;
    if (candidate !== handle && !RESERVED_HANDLES.has(candidate) && (await free(candidate)))
      suggestions.push(candidate);
  }
  return suggestions;
}
