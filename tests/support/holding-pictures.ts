import type { PictureChecker } from "../../src/lib/server/picture-check.ts";

/** A picture check that is never sure, so every picture it sees is held for a person. */
export const holdingPictures: PictureChecker = {
  name: "vendor",
  check: async () => ({ verdict: "unsure", sure: 0, saw: "", costMicros: 0 }),
};
