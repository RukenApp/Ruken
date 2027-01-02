import type { Facts } from "./json-ld.ts";
import { socials } from "./socials.ts";

const url = "https://ruken.io/";
/** What Home says Ruken is. */
export const homeFacts: Facts = {
  "@graph": [
    { "@type": "Organization", name: "Ruken", url, logo: url + "icon.png", sameAs: socials.map(({ href }) => href) },
    { "@type": "WebSite", name: "Ruken", url },
  ],
};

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
