// Match Kit route IDs, including dynamic segments. New page families need an explicit decision.
const show = new Set([
  "/how-we-choose", "/for-makers", "/how-makers-are-paid", "/press", "/[...missing=stray]",
  "/about", "/terms", "/help", "/help/[...missing]", "/help/topic/[topic=topic]", "/help/[article=article]", "/[bare=bare]",
  "/make/[game]/reviews", "/make/[game]/talks", "/held",
  "/studio", "/make", "/make/new", "/make/[game]/playtesters", "/make/[game]/[question=question]",
  "/make/[game]/agreement", "/make/[game]", "/make/[game]/play", "/make/[game]/report",
  "/make/[game]/check", "/make/[game]/page", "/make/[game]/page/post", "/make/[game]/clips", "/make/[game]/numbers",
  "/make/[game]/store", "/make/[game]/store/new", "/make/[game]/store/[extra=id]", "/make/[game]/store/[extra=id]/[step=extrastep]",
  "/make/[game]/achievements", "/make/[game]/achievements/new", "/make/[game]/achievements/[award=id]", "/make/[game]/achievements/[award=id]/[step=awardstep]", "/make/[game]/kit",
  "/legal/maker-agreement", "/", "/[handle=at]",
  "/feed", "/feed/followed", "/feed/your-turn", "/g/[slug]",
  "/me", "/search", "/sign-in",
  "/sign-up", "/forgot-password", "/sign-out", "/join",
  "/join/pay", "/join/done",
]);

export function consentRoute(routeId: string): "show" | "defer" | "machine" | undefined {
  // A group such as (public) is in the id, but not in the address.
  const id = routeId.replace(/\/\([^/]+\)/g, "") || "/";
  if (id === "/inbox" || id.startsWith("/inbox/") || id === "/make/inbox" || id.startsWith("/make/inbox/")) return "show";
  if (id === "/make/page" || id.startsWith("/make/page/") || id === "/settings" || id.startsWith("/settings/")) return "show";
  // What a provider's form comes back to, and the pretend form, are pages inside a page.
  if (id === "/studio/money/pay/done" || id === "/studio/money/pay/test-form") return "machine";
  if (id.startsWith("/studio/money/")) return "show";
  if (id === "/news" || id.startsWith("/news/")) return "show";
  if (id === "/staff" || id.startsWith("/staff/")) return "show";
  if (show.has(id) || id.startsWith("/me/") || id.startsWith("/g/[slug]/")) return "show";
  if (id === "/cookies" || id === "/privacy" || id === "/play/[slug]" || id.startsWith("/parent/")) return "defer";
  if (id === "/robots.txt" || id === "/sitemap.xml") return "machine";
  if (id === "/make/github" || id === "/make/github/callback") return "machine";
  if (id === "/out/[link]" || id === "/p/[token]" || id === "/errors-check" || /^\/(health|(?:api|jobs|webhooks|media)\/)/.test(id)) return "machine";
  return undefined;
}
