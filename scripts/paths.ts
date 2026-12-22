import { sep } from "node:path";

/** A path as this repo writes it, with `/` between folders. Only Windows joins with `\`, so elsewhere nothing changes. */
export const slashed = (path: string, separator = sep) => path.split(separator).join("/");
