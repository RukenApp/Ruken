import { fakeCode, gate, signInQuery } from "../../../../../../features/creators/creators.ts";
import { asked } from "../../../../../../lib/words/asked.ts";
import { pickCreatorsWords } from "../../../../../../lib/words/creators/index.ts";
import { match } from "../../../../../../params/place.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };
const headers = {
  ...noStore,
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'",
};
const names = [
  "rosa",
  "leo",
  "rosa_ended",
  "rosa_gone",
  "rosa_grownups",
  "rosa_unsure",
  "rosa_renamed",
  "rosa_untitled",
  "rosa_missing",
  "rosa_down",
];
const proof = /^[A-Za-z0-9_-]{43}$/;
const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// A standalone form like the place's own. Nothing to hydrate, and no app shell, analytics or third-party requests.
export const GET: RequestHandler = ({ locals, params }) => {
  if (!gate(locals.root, "/studio/creator/streams/fake/[page]"))
    return new Response(null, { status: 404, headers: noStore });
  const query = signInQuery(locals);
  const place = query.get("place") ?? "",
    state = query.get("state") ?? "",
    challenge = query.get("challenge") ?? "";
  if (params.page === "player" || params.page === "channel") {
    const name = query.get("name") ?? "",
      player = params.page === "player";
    if (
      !match(place) ||
      (player && (place !== "twitch" || !gate(locals.root, "playerHere"))) ||
      !/^[a-z0-9_-]{1,100}$/i.test(name)
    )
      return new Response(null, { status: 404, headers: noStore });
    const { locale, viewer, places } = pickCreatorsWords(asked());
    const down = name.endsWith("_down"),
      ended = name.endsWith("_ended");
    const title = escape(down ? viewer.wont : ended ? viewer.over(name) : viewer.title(name));
    const policy = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors " + (player ? "'self'" : "'none'");
    return new Response(
      `<!doctype html><html lang="${escape(locale)}" data-state="${down ? "down" : ended ? "ended" : "live"}">
<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title>
<style>:root { color-scheme: dark; } body { display: grid; place-items: center; margin: 0; min-height: 100vh; font: 1rem system-ui; text-align: center; overflow-wrap: anywhere; }</style>
<main><h1>${title}</h1><p>${escape(places[place])}</p></main></html>`,
      { headers: { ...headers, "content-security-policy": policy } },
    );
  }
  if (params.page !== "sign-in" || !locals.viewer) return new Response(null, { status: 404, headers: noStore });
  if (!match(place) || !proof.test(state) || !proof.test(challenge))
    return new Response(null, { status: 404, headers: noStore });
  const {
    locale,
    places,
    channel: { preview },
  } = pickCreatorsWords(asked());
  const title = escape(preview.title(places[place]));
  const button = (code: string, name: string) => `<button name="code" value="${escape(code)}">${escape(name)}</button>`;
  return new Response(
    `<!doctype html><html lang="${escape(locale)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${title}</title><style>:root { color-scheme: dark; } body { font: 1rem/1.4 system-ui; margin: 1rem auto; max-width: 30rem; padding: 1rem; }
form { display: grid; gap: .5rem; } button { min-height: 3rem; font: inherit; }</style>
<h1>${title}</h1><p>${escape(preview.line)}</p><form method="get" action="/studio/creator/streams/back/${place}">
<input type="hidden" name="state" value="${state}">
${names.map(name => button(fakeCode(name, challenge), name)).join("")}
${button("no", preview.no)}${button("down", preview.down)}</form></html>`,
    { headers },
  );
};
