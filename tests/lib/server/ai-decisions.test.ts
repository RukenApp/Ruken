import { expect, it } from "bun:test";
import { createFakeDecisions, createOffDecisions, type Decisions } from "../../../src/lib/server/ai-decisions.ts";

const ask = (decisions: Decisions, text: string) => decisions.decide({ purpose: "post", rule: "Be kind.", text });

it("off is never sure, whatever the text says", async () => {
  const off = createOffDecisions();
  expect(off.name).toBe("off");
  for (const text of ["Great game", "[clearly bad]", "[maybe bad]", ""])
    expect(await ask(off, text)).toEqual({ verdict: "unsure", sure: 0, saw: "", costMicros: 0 });
});

it("the fake decides from the marker words alone, the same way each time", async () => {
  const fake = createFakeDecisions();
  expect(fake.name).toBe("fake");
  for (const purpose of ["game", "report", "post"] as const)
    for (const [text, verdict, sure, saw] of [
      ["Great game", "fine", 97, ""],
      ["Go away. [clearly bad]", "no", 97, "seeded_clearly_bad"],
      ["Hmm. [maybe bad]", "no", 75, "seeded_maybe_bad"],
      ["Hmm. [hard to say]", "unsure", 40, "seeded_hard_to_say"],
      ["[hard to say] and [clearly bad]", "no", 97, "seeded_clearly_bad"],
      ["Free coins! [clearly bad: scam]", "no", 97, "scam"],
      ["[maybe bad: hateful] and [clearly bad: ads]", "no", 97, "ads"],
      ["[clearly bad: Not a code!]", "fine", 97, ""],
    ] as const)
      for (let turn = 0; turn < 2; turn++)
        expect(await fake.decide({ purpose, rule: "Be kind.", text })).toMatchObject({
          verdict,
          sure,
          saw,
          costMicros: 0,
        });
});

it("the fake reads markers from the text and never from the rule", async () => {
  expect(
    await createFakeDecisions().decide({ purpose: "post", rule: "[clearly bad]", text: "Great game" }),
  ).toMatchObject({ verdict: "fine" });
});
