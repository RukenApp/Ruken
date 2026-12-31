import { newestFirst } from "../../features/pages/company/posts.ts";
import { KINDS } from "../../features/letters/letters.browser.ts";
import { articles, answerLink, topics } from "../../features/pages/help/articles.ts";
import { PUBLIC_ORIGIN } from "../../features/shell/host.ts";
import type { RequestHandler } from "./$types";

const paths = [
  "/",
  "/how-we-choose",
  "/for-makers",
  "/how-makers-are-paid",
  "/about",
  "/press",
  "/apps",
  "/news",
  ...newestFirst.map(post => "/news/" + post),
  "/contact",
  ...KINDS.map(kind => "/contact/" + kind),
  "/copyright",
  "/accessibility",
  "/licenses",
  "/terms",
  "/privacy",
  "/cookies",
  "/help",
  ...topics.map(topic => "/help/topic/" + topic),
  ...articles.map(article => answerLink(article)),
  "/legal/maker-agreement",
];
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...paths.map(path => "  <url><loc>" + PUBLIC_ORIGIN + path + "</loc></url>"),
  "</urlset>",
].join("\n");

export const GET: RequestHandler = () =>
  new Response(sitemap, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
      vary: "host",
    },
  });
