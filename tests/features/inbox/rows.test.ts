import { expect, it } from "bun:test";
import { decodeCursor, encodeCursor } from "../../../src/features/inbox/rows.ts";

it("round trips only canonical dates, keys and base64url", () => {
  const at = "2026-12-20T12:00:00.000Z", key = "talk_reply:seed-a_1";
  const value = encodeCursor({ at, key });
  expect(decodeCursor(value)).toEqual({ at, key });
  for (const bad of ["", "A", "!", value + "=", "a".repeat(201), btoa(at + "|" + key + "|"),
    ...["", "unknown:id", "talk_reply:", "talk_reply:a:b", "talk_reply: a"].map(key => encodeCursor({ at, key })),
    ...["today", at.replace("12-20", "02-30"), at.replace("Z", "")].map(at => encodeCursor({ at, key }))])
    expect(decodeCursor(bad)).toBeNull();
});
