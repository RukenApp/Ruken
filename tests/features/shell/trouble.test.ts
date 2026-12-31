// What someone signed in gets while nobody can say who they are (src/features/shell/trouble.ts), and the page that stands
// when nothing else can be drawn (src/error.html).
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { troubleAnswer, troubleHtml, troublePage, withoutAccount } from "../../../src/features/shell/trouble.ts";
import { icons } from "../../../src/lib/ui/icons.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as en } from "../../../src/lib/words/en.ts";
import { words as fr } from "../../../src/lib/words/fr.ts";

const html = readFileSync(new URL("../../../src/error.html", import.meta.url), "utf8");

describe("the page when nothing else can be drawn", () => {
  it("says what the app's own page says, in its colours, and asks for no other file", () => {
    const body = html.slice(html.indexOf("<body"));
    expect(html).toContain(`<title>${en.pageBroke.title}</title>`);
    expect(body).toContain(`<h1>${en.pageBroke.title}</h1>`);
    expect(body).toContain(`<p>${en.pageBroke.line}</p>`);
    expect(body).toContain(`<a href="">${en.common.tryAgain}</a>`);
    expect(body.replaceAll(" />", "/>")).toContain(icons.flag.replaceAll(" />", "/>"));
    const tokens = readFileSync(new URL("../../../src/lib/ui/tokens.css", import.meta.url), "utf8").toLowerCase();
    const colours = [...html.matchAll(/#[0-9a-f]{6}\b/gi)].map(([colour]) => colour.toLowerCase());
    expect(colours.length).toBeGreaterThan(5);
    expect(colours.filter(colour => !tokens.includes(colour))).toEqual([]);
    expect(html).not.toMatch(/<script|url\(|@import|https?:/i);
  });

  it("speaks the person's language", () => {
    addWords({ "./fr.ts": fr });
    const said = troubleHtml("fr");
    expect(said).toContain('<html lang="fr">');
    for (const words of [fr.pageBroke.title, fr.pageBroke.line, fr.common.tryAgain]) expect(said).toContain(words);
    for (const words of [en.pageBroke.line, en.common.tryAgain, "%sveltekit"])
      expect(said.slice(said.indexOf("<html"))).not.toContain(words);
  });

  it("is never kept, and says when to come back", async () => {
    for (const answer of [troublePage("en"), troubleAnswer()]) {
      expect(answer.status).toBe(503);
      expect(answer.headers.get("cache-control")).toBe("private, no-store");
      expect(answer.headers.get("retry-after")).toBe("5");
    }
    expect(await troubleAnswer().json()).toEqual({ message: "unavailable" });
  });
});

describe("a request while nobody can say who asks", () => {
  const ask = (route: string | null, path: string, page = true, data = false) =>
    withoutAccount({ route, path, page, data });

  it("shows the page that didn't load where the account matters", () => {
    for (const path of ["/feed", "/settings", "/studio", "/me"]) expect(ask(path, path)).toBe("page");
  });
  it("shows it for a link that would send them to sign in", () => {
    for (const path of ["/p/[token]", "/i/[token]", "/make/github/callback"])
      expect(ask(path, path, false)).toBe("page");
  });
  it("refuses a page's data and what the app asks for", () => {
    expect(ask("/feed", "/feed", true, true)).toBe("refuse");
    expect(ask("/api/feed", "/api/feed", false)).toBe("refuse");
  });
  it("goes on where it doesn't: pages to read, signing out, files, and addresses there is nothing at", () => {
    for (const path of ["/terms", "/privacy", "/help", "/how-we-choose"])
      expect(ask("/(public)" + path, path)).toBe("go on");
    expect(ask("/sign-out", "/sign-out")).toBe("go on");
    expect(ask("/health", "/health", false)).toBe("go on");
    expect(ask(null, "/nothing")).toBe("go on");
  });
});
