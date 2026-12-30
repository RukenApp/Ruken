import { expect, it } from "bun:test";
import { friendFace } from "../../../src/features/sends/friends.ts";
import { sendLimit } from "../../../src/features/sends/limits.ts";
import { readSend } from "../../../src/features/sends/send.ts";
import { groupSends } from "../../../src/features/sends/your-turn.ts";
import { TestClock } from "../../support/test-clock.ts";
import { call } from "./handlers.ts";

const friend = { handle: "test-friend", name: "Friend", photoKey: "picture" };
const game = "test-game";
const to = [friend.handle];

it("only returns a photo for someone known to be an adult", () => {
  const clock = new TestClock("2026-12-19T12:00:00Z");
  for (const adultOn of [null, new Date("2026-12-20")])
    expect(friendFace({ ...friend, adultOn }, clock)).toEqual({ ...friend, photoKey: null });
  expect(friendFace({ ...friend, adultOn: new Date("2026-12-19") }, clock)).toEqual(friend);
});

it("takes one to fifty handles, counting each friend once", () => {
  const fifty = Array.from({ length: 50 }, (_, i) => "test-" + i);
  expect(readSend({ game, to: fifty })).toEqual({ game, to: fifty });
  expect(readSend({ game, to: [...to, ...to] })).toEqual({ game, to });
  for (const bad of [[], [...fifty, "extra"], [null], [42], "name"]) expect(readSend({ game, to: bad })).toBeNull();
});

it("keeps the newest order and only unseen sends after the cutoff contribute to the dot", () => {
  const row = { gameId: game, from: friend, seenAt: null, sentAt: new Date(1) };
  const second = { ...row, gameId: "second", sentAt: new Date(2) };
  const newest = { ...row, seenAt: new Date(4), sentAt: new Date(3) };
  expect(groupSends([newest, second, row], [{ gameId: game, removedAt: new Date(1) }])).toEqual([
    { gameId: game, senders: [friend], unseen: false },
    { gameId: "second", senders: [friend], unseen: true },
  ]);
});

it("charges the batch to each named counter and propagates the refusal", async () => {
  const hits: [string, number | undefined][] = [];
  const result = await sendLimit(
    {
      count: async () => 0,
      hit: async (key, rule, by) => {
        hits.push([key, by]);
        return rule.max < 3 ? { allowed: false, retryAfterSeconds: 10 } : { allowed: true };
      },
    },
    "test",
    {
      rules: [
        { name: "one", rule: { max: 3, windowMs: 1000 } },
        { name: "two", rule: { max: 2, windowMs: 10000 } },
      ],
    },
    3,
  );
  expect(hits).toEqual([
    ["api:send:one:test", 3],
    ["api:send:two:test", 3],
  ]);
  expect(result).toEqual({ allowed: false, retryAfterSeconds: 10 });
});

it("refuses invalid requests before opening any database connection", async () => {
  await call("friends", 401, { userId: "" });
  for (const action of ["send", "remove", "seen"] as const) {
    for (const origin of ["", "https://other.test"]) await call(action, 403, { origin, userId: "" });
    await call(action, 401, { userId: "" });
  }
  for (const action of ["send", "remove"] as const) {
    const body = action === "send" ? { game, to } : { game };
    for (const invalid of ["bad slug", "bad\0slug", "A"]) await call(action, 404, { body: { ...body, game: invalid } });
    for (const id of ["", "wrong"]) await call(action, 400, { body, id });
    await call(action, 400, { body: { ...body, extra: true } });
    await call(action, 400, { body: "{" });
    await call(action, 413, { body: "x".repeat(8193) });
    await call(action, 415, { body, type: "text/plain" });
  }
  for (const handle of ["wrong handle", "bad\0name", "A"])
    await call("send", 404, { body: { game, to: [...to, handle] } });
});

it("rejects invalid talk send requests before reading the talk", async () => {
  const body = { to };
  for (const origin of ["", "https://elsewhere.test"]) await call("talkSend", 403, { origin, body });
  await call("talkSend", 401, { userId: "", body });
  await call("talkSend", 415, { type: "text/plain", body });
  await call("talkSend", 413, { body: "é".repeat(4097) });
  for (const id of ["", "bad", "AAAABBBB-CCCC-DDDD-EEEE-000000000000"]) await call("talkSend", 400, { id, body });
  for (const invalid of [
    "{",
    [],
    {},
    { to, game },
    { to: [] },
    { to: [null] },
    { to: ["bad handle"] },
    { to: [...to, ...to] },
    { to: Array.from({ length: 51 }, (_, i) => "pal-" + i) },
  ])
    await call("talkSend", 400, { body: invalid });
});
