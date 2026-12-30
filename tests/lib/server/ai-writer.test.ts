import { expect, it } from "bun:test";
import { createFakeWriter, createOffWriter, SEEDED_QUESTIONS } from "../../../src/lib/server/ai-writer.ts";

const purposes = ["brief", "ask", "summary", "how_to"] as const;

it("off writes nothing for any purpose", async () => {
  const off = createOffWriter();
  expect(off.name).toBe("off");
  for (const purpose of purposes)
    expect(await off.write({ purpose, question: SEEDED_QUESTIONS[purpose], facts: {} })).toEqual({ cannot: "off" });
});

it("the fake answers each seeded question the same way each time, at no cost", async () => {
  const fake = createFakeWriter();
  expect(fake.name).toBe("fake");
  for (const purpose of purposes) {
    const ask = { purpose, question: SEEDED_QUESTIONS[purpose], facts: {} };
    const first = await fake.write(ask);
    expect(first).toEqual({ words: expect.stringMatching(/\w/), looked: expect.any(Array), costMicros: 0 });
    expect((first as { looked: string[] }).looked.length).toBeGreaterThan(0);
    // A caller that changes its answer changes nobody else's.
    (first as { looked: string[] }).looked.length = 0;
    expect(((await fake.write(ask)) as { looked: string[] }).looked.length).toBeGreaterThan(0);
  }
});

it("the fake cannot answer any other question, or a seeded one asked for another purpose", async () => {
  const fake = createFakeWriter();
  for (const question of ["", "How many members are left-handed?", "constructor", SEEDED_QUESTIONS.summary])
    expect(await fake.write({ purpose: "ask", question, facts: {} })).toEqual({ cannot: "unsure" });
});
