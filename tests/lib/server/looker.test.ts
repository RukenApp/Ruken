import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { createFakeLooker, createOffLooker, type Look } from "../../../src/lib/server/looker.ts";

const look = (wrote: string, pictures: Look["pictures"] = []): Look => ({
  rules: "[scam 99]",
  wrote,
  around: { game: "[scam 98]" },
  pictures,
  questions: ["child", "scam", "game"].map(name => ({ name, ask: "[scam 97]" })),
});
const sound = (marks: string) => ({ bytes: new TextEncoder().encode("ftyp" + marks), ms: 5_000 });
function fake(shut?: "money" | "key") {
  const looker = createFakeLooker(shut);
  if (looker.name !== "fake") throw new Error("This isn't the fake");
  return looker;
}

it("off has no way to look", () => {
  expect(createOffLooker()).toEqual({ name: "off" });
});

it("the fake answers each question from the markers in what was written, and never from the rest", async () => {
  const said = async (wrote: string) => await fake().look(look(wrote));
  expect(await said("Great game")).toEqual({ got: "answers", answers: { child: 3, scam: 3, game: 3 }, costMicros: 0 });
  expect(await said("Free coins! [scam 97] [game refused] [child 120] [other 50]")).toEqual({
    got: "answers",
    answers: { child: 100, scam: 97, game: "refused" },
    costMicros: 0,
  });
  for (const got of ["refused", "unread", "later", "money", "key", "mistake"] as const) {
    expect(await said(`Hi [checker ${got}] [scam 97]`)).toEqual({ got, costMicros: 0 });
    expect(await fake().glance(look(`[checker ${got}]`))).toEqual({ got });
  }
});

it.each(["money", "key"] as const)(
  "the fake whose %s is no good turns every call away, whatever was written",
  async shut => {
    for (const wrote of ["Great game", "[child 90] Meet me"]) {
      expect(await fake(shut).look(look(wrote))).toEqual({ got: shut, costMicros: 0 });
      expect(await fake(shut).glance(look(wrote))).toEqual({ got: shut });
      expect(await fake(shut).hear(sound(wrote))).toEqual({ got: shut, costMicros: 0 });
    }
  },
);

it("the fake reads a marker from the end of a picture, and an ordinary one has none", async () => {
  const bytes = new Uint8Array(readFileSync("tests/support/pictures/refused.png"));
  const picture = (marker: string) => [
    { bytes: new Uint8Array([...bytes, ...new TextEncoder().encode(marker)]), contentType: "image/png" },
  ];
  expect(await fake().look(look("", picture("")))).toMatchObject({ answers: { child: 3, scam: 3 } });
  expect(await fake().look(look("", picture("[child 60]")))).toMatchObject({ answers: { child: 60, scam: 3 } });
});

it("the fake's free checker knows only its own harms, from 50 up", async () => {
  expect(await fake().glance(look("[scam 97] [sexual 50] [attack 49] [gore 80] [child refused]"))).toEqual({
    got: "flags",
    flags: ["sexual", "gore"],
  });
});

it("the fake hears the markers in a clip's sound, and nothing in one with none", async () => {
  expect(await fake().hear(sound(""))).toEqual({ got: "words", words: "", costMicros: 0 });
  expect(await fake().hear(sound("abc [scam 97] def [child refused] [checker later]"))).toEqual({
    got: "words",
    words: "[scam 97] [child refused] [checker later]",
    costMicros: 0,
  });
  for (const got of ["refused", "unread", "later", "money", "key", "mistake"] as const)
    expect(await fake().hear(sound(`[scam 97] [sound ${got}]`))).toEqual({ got, costMicros: 0 });
});
