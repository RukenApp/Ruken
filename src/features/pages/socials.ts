/** Ruken's own pages on other sites, in the order the foot lists them. A line here adds one to the foot and to Home's facts. */
const pages = {
  X: "https://x.com/rukenapp",
  Substack: "https://rukenapp.substack.com/",
  LinkedIn: "https://www.linkedin.com/company/rukenapp/",
} as const;

export const SUBSTACK = pages.Substack;
/** The names are the sites' own, so they are the same in every language. */
export const socials = Object.entries(pages).map(([label, href]) => ({ label, href }));
