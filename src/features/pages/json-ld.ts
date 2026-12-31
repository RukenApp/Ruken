/** Facts in schema.org's words. A fact can hold more facts. */
export interface Facts {
  [name: string]: string | number | readonly string[] | Facts | Facts[];
}

const url = "https://ruken.io/";
/** What Home says Ruken is. */
export const homeFacts: Facts = {
  "@graph": [
    { "@type": "Organization", name: "Ruken", url, logo: url + "icon.png" },
    { "@type": "WebSite", name: "Ruken", url },
  ],
};

/** What a game's page says it is. Search engines show a game that runs in the browser as an app. */
export const gameFacts = (game: {
  name: string;
  line: string;
  slug: string;
  maker: string;
  poster?: string;
}): Facts => ({
  "@type": ["VideoGame", "WebApplication"],
  name: game.name,
  description: game.line,
  url: url + "g/" + game.slug,
  applicationCategory: "GameApplication",
  operatingSystem: "Any",
  author: { "@type": "Person", name: game.maker },
  ...(game.poster ? { image: new URL(game.poster, url).href } : {}),
});

/** Whose page a maker's page is. */
export const makerFacts = (maker: { name: string; handle: string; line?: string | null }): Facts => ({
  "@type": "ProfilePage",
  mainEntity: {
    "@type": "Person",
    name: maker.name,
    alternateName: "@" + maker.handle,
    url: url + "@" + maker.handle,
    ...(maker.line ? { description: maker.line } : {}),
  },
});

/** The way from Help to an answer, for the line above it in search. */
export const wayFacts = (steps: readonly { name: string; path: string }[]): Facts => ({
  "@type": "BreadcrumbList",
  itemListElement: steps.map(({ name, path }, at) => ({
    "@type": "ListItem",
    position: at + 1,
    name,
    item: new URL(path, url).href,
  })),
});

/** One block of facts for search engines. A name can hold `</script>`, so each character that could end the block, or
 *  break its line, is written as its number. */
export function jsonLd(facts: Facts): string {
  const text = JSON.stringify({ "@context": "https://schema.org", ...facts }).replace(
    /[<>&\u2028\u2029]/g,
    at => "\\u" + at.charCodeAt(0).toString(16).padStart(4, "0"),
  );
  return `<script type="application/ld+json">${text}</script>`;
}
