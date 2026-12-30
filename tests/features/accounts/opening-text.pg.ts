import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { textCountryOpenThenForget } from "../../../src/features/accounts/accounts.ts";
import { TextError, TextNotSetUp, type TextMessage, type TextResult } from "../../../src/lib/server/text.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// The one text promised by "Tell me when": the number goes once it is sent, stays when it isn't, and is never texted twice.

const waiting = { countryCode: "GB", phoneNumber: "+447700900123" },
  clock = new TestClock("2026-12-23T12:00:00Z");
let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
});
afterAll(() => database?.stop());
beforeEach(async () => {
  await database.prisma.countryWaitlist.deleteMany();
  await database.prisma.countryWaitlist.create({ data: waiting });
});

const went = (): Promise<TextResult> => Promise.resolve({ sent: true, providerId: "SM1" });
const kept = () => database.prisma.countryWaitlist.count({ where: waiting });
/** Texts the number, and answers how it went and what was sent. */
async function text(answer: () => Promise<TextResult>, times = 1) {
  const sent: TextMessage[] = [];
  const send = (message: TextMessage) => {
    sent.push(message);
    return answer();
  };
  const said = spyOn(console, "error").mockImplementation(() => {});
  try {
    const results = await Promise.all(
      Array.from({ length: times }, () =>
        textCountryOpenThenForget({ db: database.prisma, texter: { send }, clock }, waiting, "Ruken is open."),
      ),
    );
    expect(said.mock.calls.flat().join(" ")).not.toContain(waiting.phoneNumber);
    return { results, sent };
  } finally {
    said.mockRestore();
  }
}

it("sends the text and deletes the number, and only for that country", async () => {
  await database.prisma.countryWaitlist.create({ data: { ...waiting, countryCode: "IE" } });
  expect(await text(went)).toEqual({
    results: ["texted"],
    sent: [{ to: waiting.phoneNumber, line: "news", body: "Ruken is open." }],
  });
  expect(await database.prisma.countryWaitlist.findMany({ select: { countryCode: true, notifiedAt: true } })).toEqual([
    { countryCode: "IE", notifiedAt: null },
  ]);
});

it("sends one text when several runs take the same number", async () => {
  const { results, sent } = await text(went, 5);
  expect(results.sort()).toEqual(["not-waiting", "not-waiting", "not-waiting", "not-waiting", "texted"]);
  expect(sent).toHaveLength(1);
  expect(await kept()).toBe(0);
});

it.each([
  ["Twilio says no", () => Promise.reject(new TextError(400, 21610))],
  ["texting isn't set up", () => Promise.reject(new TextNotSetUp())],
  ["the number may not be texted here", () => Promise.resolve({ sent: false, why: "allowlist" } as const)],
])("keeps the number and can try again when %s", async (_, answer) => {
  expect((await text(answer)).results).toEqual(["not-sent"]);
  expect(await kept()).toBe(1);
  expect((await text(went)).results).toEqual(["texted"]);
  expect(await kept()).toBe(0);
});

it.each([
  ["no answer came", () => Promise.reject(new TypeError("network"))],
  ["Twilio broke", () => Promise.reject(new TextError(500, null))],
  ["Twilio is too busy", () => Promise.reject(new TextError(503, null))],
])("keeps the number but never texts it again when %s", async (_, answer) => {
  expect((await text(answer)).results).toEqual(["unsure"]);
  expect(await kept()).toBe(1);
  expect(await text(went)).toEqual({ results: ["not-waiting"], sent: [] });
});
