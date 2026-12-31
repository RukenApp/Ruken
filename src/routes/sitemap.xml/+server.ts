import { postsOf } from "../../features/pages/company/posts.ts";
import { KINDS } from "../../features/letters/letters.browser.ts";
import { answerLink, articlesOf, topicsOf } from "../../features/pages/help/articles.ts";
import { PUBLIC_ORIGIN } from "../../features/shell/host.ts";
import { isOff, type Hidden } from "../../lib/hidden.ts";
import type { RequestHandler } from "./$types";

const pathsWithout = (off: (what: Hidden) => boolean) => [
  "/",
  "/how-we-choose",
  "/for-makers",
  ...(off("store") ? [] : ["/how-makers-are-paid"]),
  "/about",
  "/press",
  ...(off("apps") ? [] : ["/apps"]),
  "/news",
  ...postsOf(off).map(post => "/news/" + post),
  "/rules",
  "/contact",
  ...KINDS.map(kind => "/contact/" + kind),
  "/copyright",
  "/accessibility",
  "/licenses",
  "/terms",
  "/privacy",
  "/cookies",
  "/help",
  ...topicsOf(off).map(topic => "/help/topic/" + topic),
  ...articlesOf(off).map(article => answerLink(article)),
  "/legal/maker-agreement",
];
const sitemap = (paths: string[]) =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...paths.map(path => "  <url><loc>" + PUBLIC_ORIGIN + path + "</loc></url>"),
    "</urlset>",
  ].join("\n");

export const GET: RequestHandler = ({ locals }) =>
  new Response(sitemap(pathsWithout(what => isOff(locals.root, what))), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
      vary: "host",
    },
  });
