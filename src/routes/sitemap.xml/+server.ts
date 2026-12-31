import { listedPlaces } from "../../features/feed/feed.ts";
import { COOKIES_CHANGED, PRIVACY_CHANGED, TERMS_CHANGED } from "../../features/pages/changed.ts";
import { posts, postsOf } from "../../features/pages/company/posts.ts";
import { KINDS } from "../../features/letters/letters.browser.ts";
import { answerLink, articlesOf, topicsOf } from "../../features/pages/help/articles.ts";
import { PUBLIC_ORIGIN } from "../../features/shell/host.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";
import { spoken } from "../../lib/words/every.ts";
import type { RequestHandler } from "./$types";

interface Place {
  path: string;
  /** The day it last changed, as 2026-12-20, where that is known. */
  changed?: string;
  /** Written in English alone, so it has one address. */
  english?: boolean;
}
const day = (date: Date) => date.toISOString().slice(0, 10);

const pagesWithout = (off: (what: Hidden) => boolean): Place[] => [
  { path: "/" },
  { path: "/how-we-choose" },
  { path: "/for-makers" },
  ...(off("store") ? [] : [{ path: "/how-makers-are-paid" }]),
  { path: "/about" },
  { path: "/press" },
  ...(off("apps") ? [] : [{ path: "/apps" }]),
  { path: "/news", changed: postsOf(off).map(post => posts[post].on)[0] },
  ...postsOf(off).map(post => ({ path: "/news/" + post, changed: posts[post].on })),
  { path: "/contact" },
  ...KINDS.map(kind => ({ path: "/contact/" + kind })),
  { path: "/copyright" },
  { path: "/accessibility" },
  { path: "/terms", changed: day(TERMS_CHANGED), english: true },
  { path: "/privacy", changed: day(PRIVACY_CHANGED), english: true },
  { path: "/cookies", changed: day(COOKIES_CHANGED), english: true },
  { path: "/help" },
  ...topicsOf(off).map(topic => ({ path: "/help/topic/" + topic })),
  ...articlesOf(off).map(article => ({ path: answerLink(article) })),
  { path: "/legal/maker-agreement", english: true },
];

/** One address for each language, and beside each the others: what search engines need to show someone the one in theirs. */
function written({ path, changed, english }: Place) {
  const plain = PUBLIC_ORIGIN + path,
    at = (language: string) => (language === "en" ? plain : plain + "?lang=" + language),
    languages = english ? ["en"] : spoken;
  const others = english
    ? ""
    : ["x-default", ...languages]
        .map(
          language =>
            `<xhtml:link rel="alternate" hreflang="${language}" href="${language === "x-default" ? plain : at(language)}"/>`,
        )
        .join("");
  return languages.map(
    language => `  <url><loc>${at(language)}</loc>${changed ? `<lastmod>${changed}</lastmod>` : ""}${others}</url>`,
  );
}

export const GET: RequestHandler = async ({ locals }) => {
  // The owner keeps games and makers out of search until everyone can join (slice 6, decision 9). They come by themselves then.
  const listed = locals.root.inviteOnly ? null : await listedPlaces();
  const places: Place[] = [
    ...pagesWithout(what => isOff(locals.root, what)),
    ...(listed?.games.map(({ slug }) => ({ path: "/g/" + slug })) ?? []),
    ...(listed?.makers.map(handle => ({ path: "/@" + handle })) ?? []),
  ];
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...places.flatMap(written),
    "</urlset>",
  ].join("\n");
  return new Response(sitemap, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
      vary: "host",
    },
  });
};
