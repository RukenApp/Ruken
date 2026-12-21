// Match Kit route IDs, including dynamic segments. New page families need an explicit decision.
const show = new Set([
  "/about", "/terms", "/help", "/help/[...missing]", "/help/topic/[topic=topic]", "/help/[article=article]", "/[bare=bare]",
  "/staff/reports/help/[id=id]", "/staff", "/staff/games", "/staff/games/[slug]", "/staff/reports", "/staff/reports/[slug]",
  "/staff/reports/post/[kind=post]/[id=id]", "/make/[game]/reviews", "/make/[game]/talks",
  "/studio", "/make", "/make/new", "/make/[game]/playtesters", "/make/[game]/[question=question]",
  "/make/[game]/agreement", "/make/[game]", "/make/[game]/play", "/make/[game]/report",
  "/make/[game]/check", "/make/[game]/page", "/make/[game]/page/post", "/make/[game]/clips", "/make/[game]/numbers",
  "/legal/maker-agreement", "/", "/[handle=at]",
  "/feed", "/feed/followed", "/feed/your-turn", "/g/[slug]",
  "/me", "/search", "/sign-in",
  "/sign-up", "/forgot-password", "/sign-out", "/join",
  "/join/pay", "/join/done",
]);

export function consentRoute(id: string): "show" | "defer" | "machine" | undefined {
  if (id === "/inbox" || id.startsWith("/inbox/") || id === "/make/inbox" || id.startsWith("/make/inbox/")) return "show";
  if (id === "/make/page" || id.startsWith("/make/page/") || id === "/settings" || id.startsWith("/settings/")) return "show";
  if (show.has(id) || id.startsWith("/me/") || id.startsWith("/g/[slug]/")) return "show";
  if (id === "/cookies" || id === "/privacy" || id === "/play/[slug]" || id.startsWith("/parent/")) return "defer";
  if (id === "/robots.txt" || id === "/sitemap.xml") return "machine";
  if (id === "/make/github" || id === "/make/github/callback") return "machine";
  if (id === "/out/[link]" || id === "/p/[token]" || id === "/errors-check" || /^\/(health|(?:api|jobs|webhooks|media)\/)/.test(id)) return "machine";
  return undefined;
}
