import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path/posix";
import { slashed } from "../../../scripts/paths.ts";
import { consentRoute } from "../../../src/features/shell/consent-routes.ts";
import { machineRoute } from "../../../src/features/shell/machine-routes.ts";

it("classifies every page and endpoint, including server-only routes", () => {
  const files = readdirSync("src/routes", { recursive: true, encoding: "utf8" }).map(path => slashed(path));
  // An address as a person types it, without its group.
  const routes = new Set(
    files
      .filter(path => /(^|\/)\+(page|server)\./.test(path))
      .map(path => ("/" + dirname(path)).replace(/\/(?:\.$|\([^/]+\))/g, "") || "/"),
  );
  expect(machineRoute("/[x+2e]well-known/change-password")).toBe(true);
  expect(consentRoute("/unknown")).toBeUndefined();
  expect(consentRoute("/play/[slug]")).toBe("defer");
  expect(consentRoute("/api/games/[slug]/report")).toBe("machine");
  expect(consentRoute("/make/[game]/playtesters")).toBe("show");
  expect(consentRoute("/p/[token]")).toBe("machine");
  for (const id of [
    "/staff",
    "/staff/games",
    "/staff/games/[slug]",
    "/staff/reports",
    "/staff/reports/[slug]",
    "/studio",
    "/studio/money",
    "/studio/money/statements/[statement=id]",
    "/make",
    "/make/new",
    "/make/[game]/[question=question]",
    "/make/[game]/agreement",
    "/make/[game]",
    "/make/[game]/play",
    "/make/[game]/try",
    "/make/[game]/report",
    "/make/studio",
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
    "/make/[game]/achievements",
    "/make/[game]/achievements/new",
    "/make/[game]/achievements/[award=id]",
    "/make/[game]/achievements/[award=id]/[step=awardstep]",
    "/make/[game]/languages",
    "/make/[game]/languages/[language=language]",
    "/make/[game]/kit",
    "/make/[game]/versions",
    "/make/[game]/versions/new",
    "/legal/maker-agreement",
    "/make/page",
    "/make/page/[room]",
    "/make/page/links",
    "/make/page/links/[link]",
    "/make/page/links/[link]/where",
    "/make/page/take-down",
  ]) {
    expect(routes.has(id), id).toBe(true);
    expect(consentRoute(id)).toBe("show");
  }
  expect(routes.has("/feed")).toBe(true);
  for (const id of routes) {
    const expected = /^\/(privacy$|cookies$|parent\/|play\/|try\/|stop-emails\/)/.test(id)
      ? "defer"
      : id === "/studio/creator/streams/back/[place=place]" ||
          id === "/studio/creator/streams/fake/[page]" ||
          /^\/(api\/|apps\/get\/|locked\/details$|i\/|p\/|out\/|jobs\/|webhooks\/|health|make\/github(?:\/callback)?$|studio\/money\/pay\/(?:done|test-form)$|media\/|errors-check$|robots\.txt$|sitemap\.xml$|\.well-known\/|\[x\+2e\]well-known\/)/.test(
            id,
          )
        ? "machine"
        : "show";
    // Frame never shows on a machine's address, so only the server's list has to know them all.
    expect(machineRoute(id) ? "machine" : consentRoute(id), id).toBe(expected);
  }
});

it.each([
  ["/(public)", "show"],
  ["/(public)/about", "show"],
  ["/(public)/help/topic/[topic=topic]", "show"],
  ["/(public)/news/[article]", "show"],
  ["/(public)/how-we-choose", "show"],
  ["/(public)/for-makers", "show"],
  ["/(public)/how-makers-are-paid", "show"],
  ["/(public)/news", "show"],
  ["/(public)/changelog", "show"],
  ["/(public)/press", "show"],
  ["/(public)/apps", "show"],
  ["/(public)/apps/get/[file]", "machine"],
  ["/(missing)/[...missing=stray]", "show"],
  ["/(missing)/[bare=bare]", "show"],
  ["/(public)/cookies", "defer"],
  ["/(public)/privacy", "defer"],
  ["/(public)/unknown", undefined],
  ["/unknown/(public)", undefined],
] as const)("answers %s as its address, whatever group it is in", (id, answer) => {
  expect(consentRoute(id)).toBe(answer);
});

it.each(["/robots.txt", "/sitemap.xml"])("serves %s to crawlers without consent UI", id => {
  expect(consentRoute(id)).toBe("machine");
});

it.each(["/privacy", "/cookies"])("lets people read %s before choosing", id => {
  expect(consentRoute(id)).toBe("defer");
});

it.each([
  "/inbox",
  "/inbox/alerts",
  "/inbox/help/[id=id]",
  "/make/inbox",
  "/make/inbox/help/[id=id]",
  "/staff/reports/help/[id=id]",
  "/about",
  "/terms",
  "/help",
  "/help/topic/[topic=topic]",
  "/help/[article=article]",
  "/[bare=bare]",
  "/me/games",
  "/me/feed",
  "/g/[slug]/reviews/write",
  "/g/[slug]/talks/[talk=id]",
  "/make/[game]/reviews",
  "/make/[game]/talks",
  "/staff/reports/post/[kind=post]/[id=id]",
])("shows consent on %s", id => {
  expect(consentRoute(id)).toBe("show");
});

it("only analytics, the video and Animations settings and a delete still owed touch device storage", () => {
  const sources = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map(path => slashed(path))
    .filter(file => !file.includes("generated/") && /\.(?:[tj]s|svelte|html)$/.test(file));
  expect(
    sources
      .sort()
      // What the server keeps at Cloudflare is on nobody's device.
      .filter(file => !file.startsWith("lib/server/"))
      .filter(file => /\b(localStorage|sessionStorage|indexedDB|caches)\b/.test(readFileSync("src/" + file, "utf8"))),
  )
    // Video quality and Animations are explicit device preferences, like language, independent of analytics consent.
    // A delete that didn't finish is remembered only until it has.
    .toEqual([
      "app.html",
      "features/shell/analytics-storage.ts",
      "features/shell/forget-events.ts",
      "lib/files/video-quality.ts",
      "lib/ui/moves.ts",
    ]);
});

it.each([
  "/api/inbox",
  "/api/inbox/seen",
  "/api/inbox/alerts",
  "/api/talks/[talk=id]/sends",
  "/api/games/[slug]/help",
  "/api/help/[thread=id]/messages",
  "/api/help/[thread=id]/state",
  "/api/help/messages/[message=id]/report",
  "/api/make/[game]/help",
  "/api/make/[game]/help/[thread=id]",
  "/api/make/[game]/help/[thread=id]/messages",
  "/api/v1/games/[game]/help",
  "/api/v1/games/[game]/help/[thread]",
  "/api/v1/games/[game]/help/[thread]/messages",
  "/api/staff/help/[message=id]",
])("treats %s as a machine request", id => {
  expect(consentRoute(id)).toBe("machine");
});

it.each([
  "/studio/money/pay",
  "/studio/money/pay/add",
  "/studio/money/tax",
  "/studio/money/shares",
  "/studio/money/shares/[ask=id]",
  "/studio/money/fans",
  "/[handle=at]/money",
  "/join",
  "/join/done",
  "/join/[handle=at]",
])("shows the consent choice in %s", id => expect(consentRoute(id)).toBe("show"));

it.each([
  "/settings/people",
  "/settings/friends",
  "/settings/texts",
  "/settings/video",
  "/make/page/banner",
  "/make/page/sections",
])("shows the consent choice in %s", id => expect(consentRoute(id)).toBe("show"));

it.each([
  "/held",
  "/locked",
  "/staff/sign-in",
  "/staff/desk",
  "/staff/find",
  "/staff/accounts/[id=id]",
  "/staff/reports/page/[handle]",
  "/staff/held",
  "/staff/safety",
  "/staff/record",
  "/staff/set-up",
  "/staff/ai",
  "/staff/money",
  "/staff/money/close",
  "/staff/money/disputes",
  "/staff/money/disputes/[dispute=id]",
  "/staff/money/fix",
  "/staff/money/payday",
  "/staff/money/people",
  "/staff/money/cash-out",
  "/staff/money/questions",
  "/staff/money/payments/[payment=id]",
  "/staff/money-held",
  "/staff/money-held/plays",
  "/staff/numbers",
  "/staff/owner",
  "/staff/people",
  "/staff/people/[id=id]",
  "/staff/first-week",
  "/staff/practice",
  "/staff/how",
  "/staff/how/[page]",
])("shows the consent choice in %s", id => expect(consentRoute(id)).toBe("show"));

it.each(["/staffing", "/studios", "/newsroom", "/held/other", "/joined"])(
  "does not know %s, which only starts like a page it knows",
  id => {
    expect(consentRoute(id)).toBeUndefined();
  },
);

it.each([
  "/api/staff/reports/page/[handle]",
  "/api/staff/accounts/[id=id]/standing",
  "/api/staff/people/[id=id]",
  "/api/appeals",
  "/api/v1/games/[game]/appeal",
  "/api/make/[game]/help/[thread=id]/messages/[message=id]/report",
  "/jobs/staff-code-reset",
])("keeps the consent UI out of %s", id => expect(consentRoute(id)).toBe("machine"));

it.each([
  "/api/people/[handle]/[kind=limit]",
  "/api/people/limits",
  "/api/people/friends-see",
  "/api/texts",
  "/webhooks/twilio",
  "/jobs/texts",
  "/api/notices",
  "/jobs/notices",
  "/jobs/help-chats",
  "/api/ruken/[chat=id]/answer",
  "/api/pages/[handle]/follows",
  "/api/make/page/banner",
  "/api/v1/page/banner",
])("keeps the consent UI out of %s", id => expect(consentRoute(id)).toBe("machine"));
