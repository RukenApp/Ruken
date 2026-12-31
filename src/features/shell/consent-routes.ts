// Match Kit route IDs, including dynamic segments. New page families need an explicit decision.
const show = new Set([
  "/apps",
  "/how-we-choose",
  "/for-makers",
  "/how-makers-are-paid",
  "/press",
  "/[...missing=stray]",
  "/about",
  "/terms",
  "/rules",
  "/contact",
  "/contact/[kind=contact]",
  "/copyright",
  "/accessibility",
  "/licenses",
  "/help",
  "/help/[...missing]",
  "/help/topic/[topic=topic]",
  "/help/[article=article]",
  "/[bare=bare]",
  "/make/[game]/reviews",
  "/make/[game]/talks",
  "/held",
  "/waiting",
  "/locked",
  "/make",
  "/make/new",
  "/make/[game]/playtesters",
  "/make/[game]/[question=question]",
  "/make/[game]/agreement",
  "/make/[game]",
  "/make/[game]/play",
  "/make/[game]/try",
  "/make/[game]/report",
  "/make/studio",
  "/make/studio/did",
  "/make/studio/history",
  "/make/studio/keys",
  "/make/[game]/check",
  "/make/[game]/ok",
  "/make/[game]/page",
  "/make/[game]/page/post",
  "/make/[game]/clips",
  "/make/[game]/numbers",
  "/make/[game]/numbers/file",
  "/make/[game]/store",
  "/make/[game]/store/new",
  "/make/[game]/store/[extra=id]",
  "/make/[game]/store/[extra=id]/[step=extrastep]",
  "/make/[game]/languages",
  "/make/[game]/languages/[language=language]",
  "/make/[game]/achievements",
  "/make/[game]/achievements/new",
  "/make/[game]/achievements/[award=id]",
  "/make/[game]/achievements/[award=id]/[step=awardstep]",
  "/make/[game]/kit",
  "/make/[game]/versions",
  "/make/[game]/versions/new",
  "/make/[game]/versions/add",
  "/make/[game]/versions/[edition]",
  "/make/[game]/versions/[edition]/[step=editionstep]",
  "/legal/maker-agreement",
  "/",
  "/[handle=at]",
  "/[handle=at]/money",
  "/feed",
  "/feed/followed",
  "/feed/your-turn",
  "/g/[slug]",
  "/c/[post=id]",
  "/me",
  "/search",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/sign-out",
  "/agree",
]);

export function consentRoute(routeId: string): "show" | "defer" | "machine" | undefined {
  // A group such as (public) is in the id, but not in the address.
  const id = routeId.replace(/\/\([^/]+\)/g, "") || "/";
  if (/^\/(inbox|join|make\/(inbox|page)|settings|news|staff|studio)(\/|$)/.test(id)) return "show";
  if (show.has(id) || id.startsWith("/me/") || id.startsWith("/g/[slug]/")) return "show";
  if (
    id === "/cookies" ||
    id === "/privacy" ||
    id === "/play/[slug]" ||
    id === "/try/[token]" ||
    id === "/stop-emails/[token]" ||
    id.startsWith("/parent/")
  )
    return "defer";
  if (id === "/robots.txt" || id === "/sitemap.xml" || id === "/.well-known/security.txt") return "machine";
  if (id === "/make/github" || id === "/make/github/callback") return "machine";
  if (
    id === "/out/[link]" ||
    id === "/locked/details" ||
    id === "/p/[token]" ||
    id === "/i/[token]" ||
    id === "/errors-check" ||
    /^\/(health|(?:api|apps\/get|jobs|webhooks|media)\/)/.test(id)
  )
    return "machine";
  return undefined;
}
