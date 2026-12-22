import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { createFakePictureChecker, createOffPictureChecker, type PictureChecker } from "../../../src/lib/server/picture-check.ts";

const check = (checker: PictureChecker, path: string, kind: "photo" | "banner" = "photo") =>
  checker.check({ bytes: new Uint8Array(readFileSync(path)), contentType: "image/png", kind });

const refused = "tests/support/pictures/refused.png";
const unsure = "tests/support/pictures/unsure.png";
// The pictures the journeys on main upload.
const ordinary = [
  "docs/mockups/player/img/landing/friends-playing.png",
  "src/stories/clips/ladder/maker-photo.jpg",
  "tests/support/sample-game/0.jpg",
];

it("off looks at nothing, so every picture shows at once", async () => {
  const off = createOffPictureChecker();
  expect(off.name).toBe("off");
  for (const path of [refused, unsure, ...ordinary])
    expect(await check(off, path)).toEqual({ verdict: "fine", sure: 0, saw: "not_checked", costMicros: 0 });
});

it("the fake passes everything but the seeded test pictures", async () => {
  const fake = createFakePictureChecker();
  expect(fake.name).toBe("fake");
  for (const kind of ["photo", "banner"] as const) {
    expect(await check(fake, refused, kind)).toMatchObject({ verdict: "no", costMicros: 0 });
    expect(await check(fake, unsure, kind)).toMatchObject({ verdict: "unsure", costMicros: 0 });
    for (const path of ordinary) expect(await check(fake, path, kind)).toMatchObject({ verdict: "fine", costMicros: 0 });
  }
  expect(await fake.check({ bytes: new Uint8Array(), contentType: "image/png", kind: "photo" })).toMatchObject({ verdict: "fine" });
});

it("the fake reads only the picture's own bytes from a larger buffer", async () => {
  const bytes = readFileSync(refused);
  const larger = new Uint8Array(bytes.length + 8);
  larger.set(bytes, 4);
  expect(await createFakePictureChecker().check({ bytes: larger.subarray(4, 4 + bytes.length), contentType: "image/png", kind: "photo" }))
    .toMatchObject({ verdict: "no" });
});
