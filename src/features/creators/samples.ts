import { notBuilt } from "./not-built.ts";

/** Whether a file is one of the repository's three sample clips, which are all that is taken outside production. Unit A3. */
export const isSample: (file: { bytes: number; sha256: string }) => boolean = notBuilt;
