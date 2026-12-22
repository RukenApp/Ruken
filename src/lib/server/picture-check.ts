// Every new picture and banner is looked at through the PictureChecker before anyone else sees it, never straight
// through a vendor, so the service can be picked later without touching a page (staff spec, section 5.2). No vendor
// is built: production hands out `off`, and a new picture shows at once (owner, 2026-12-22).
import { createHash } from "node:crypto";

/**
 * What a check answered. `sure` is 0 to 100. `saw` is what decided it: from the adapters here a short code or
 * nothing, never words for a screen. `costMicros` is what the call cost, in millionths of a dollar.
 */
export type Finding = { verdict: "fine" | "no" | "unsure"; sure: number; saw: string; costMicros: number };

export interface PictureChecker {
  readonly name: "off" | "fake" | "vendor";
  /** The caller treats a throw, or no answer in 5 seconds, as `unsure`. */
  check(picture: { bytes: Uint8Array; contentType: string; kind: "photo" | "banner" }): Promise<Finding>;
}

/** With no picture service, nothing looks at a new picture and it shows at once. People can still report the page. */
export function createOffPictureChecker(): PictureChecker {
  return { name: "off", check: async () => ({ verdict: "fine", sure: 0, saw: "not_checked", costMicros: 0 }) };
}

/** The seeded test pictures, by the SHA-256 of the file (tests/support/pictures). */
const SEEDED = new Map<string, Pick<Finding, "verdict" | "sure" | "saw">>([
  ["6b0191c7b3fe38448766dd781523ca3d45027df159f5948d4e5d20ba1cd157a3", { verdict: "no", sure: 97, saw: "seeded_refused" }],
  ["b6f31890d8e516dc8e73b95dd78d676a5993bf3da514cfa1b1ddd256a313c269", { verdict: "unsure", sure: 40, saw: "seeded_unsure" }],
]);

/** Everything passes but the seeded test pictures. For previews and tests; production never gets it. */
export function createFakePictureChecker(): PictureChecker {
  return {
    name: "fake",
    async check({ bytes }) {
      const seeded = SEEDED.get(createHash("sha256").update(bytes).digest("hex"));
      return { verdict: "fine", sure: 97, saw: "", ...seeded, costMicros: 0 };
    },
  };
}
