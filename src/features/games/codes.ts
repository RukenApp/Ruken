/** The name a game's own code uses for an extra, an achievement, a stat or an event: `frog-island`. The database checks the same shape. */
export const CODE_MAX = 40;

export const isCode = (code: unknown): code is string =>
  typeof code === "string" && code.length <= CODE_MAX && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(code);

/** A code made from a name. It is empty when the name has no letter or number a code can hold, so the maker picks another name. */
export const codeFrom = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\p{M}'\u2019]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, CODE_MAX)
    .replace(/-$/, "");
