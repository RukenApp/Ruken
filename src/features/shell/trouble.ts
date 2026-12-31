// What someone signed in gets while Ruken can't tell who they are, because the database doesn't answer. Going on as if
// they were a stranger would ask them to sign in again, and a save would say they may not, so a page says it didn't load
// and anything else says to try later. The pages that need nobody's account go on as for a stranger.
import page from "../../error.html?raw";
import { pickWords } from "../../lib/words/index.ts";

/** Pages that read the same for everyone. Their ids start with the group they are in. */
const FOR_EVERYONE = /^\/\([^/]+\)\/(?:about|apps|cookies|for-makers|help|how-|legal|news|press|privacy|terms)/;

/** Links that send whoever opens them on, and would send someone signed in to the sign-in page. */
const SENDS_ON = new Set([
  "/p/[token]",
  "/i/[token]",
  "/make/github",
  "/make/github/callback",
  "/studio/creator/streams/back/[place=place]",
]);

export type Without = "go on" | "page" | "refuse";

/** What a request gets when nobody can say who asks. `page`: whether a person opens it, `data`: whether Kit asks for a page's data. */
export function withoutAccount({
  route,
  path,
  page,
  data,
}: {
  route: string | null;
  path: string;
  page: boolean;
  data: boolean;
}): Without {
  if (path.startsWith("/api/")) return "refuse";
  if (route !== null && SENDS_ON.has(route)) return "page";
  // A clip, a file, a job and /health say for themselves what they can.
  if (!page || route === null || route === "/sign-out" || FOR_EVERYONE.test(route)) return "go on";
  return data ? "refuse" : "page";
}

const HEADERS = { "cache-control": "private, no-store", "retry-after": "5" };

const escaped = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

/** src/error.html with its words in this language. */
export function troubleHtml(language: string, html: string = page) {
  const { pageBroke, common } = pickWords(language);
  /** Puts `words` where the page has something between `before` and `after`. */
  const put = (all: string, [before, words, after]: readonly [string, string, string]) => {
    const at = all.indexOf(before) + before.length;
    return all.slice(0, at) + escaped(words) + all.slice(all.indexOf(after, at));
  };
  return (
    [
      ['<html lang="', language, '"'],
      ["<title>", pageBroke.title, "</title>"],
      ['data-status="', "503", '"'],
      ["<h1>", pageBroke.title, "</h1>"],
      ["<p>", pageBroke.line, "</p>"],
      ['<a href="">', common.tryAgain, "</a>"],
    ] as const
  ).reduce(put, html);
}

export const troublePage = (language: string) =>
  new Response(troubleHtml(language), {
    status: 503,
    headers: { ...HEADERS, "content-type": "text/html; charset=utf-8" },
  });

export const troubleAnswer = () => Response.json({ message: "unavailable" }, { status: 503, headers: HEADERS });
