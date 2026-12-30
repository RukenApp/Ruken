import { expect, it } from "bun:test";
import { apartOf } from "../../../src/features/people/people.ts";
import { call } from "./routes.ts";

it("checks origin, viewer, handle, type, bytes, body and command key before touching the database", async () => {
  for (const from of [null, "https://other.test"]) await call(403, { from, user: null });
  await call(401, { user: null, handle: "!" });
  await call(404, { handle: "!", type: "text/plain" });
  await call(415, { type: "text/plain", length: "9000" });
  await call(413, { length: "8193", body: "?" });
  await call(413, { body: "é".repeat(4097) });
  for (const body of ["null", "[]", "{", "{}", '{"on":1}', '{"on":true,"extra":0}']) await call(400, { body });
  for (const id of [null, "bad", "AAAAAAAA-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]) await call(400, { id });
});

it("allows absent origin on reads and refuses a mismatched one before authentication", async () => {
  await call(403, { query: "", from: "https://other.test", user: null });
  await call(401, { query: "", from: null, user: null });
});

it("needs no database for a visitor", async () => {
  expect(await apartOf(null)).toEqual({ apart: new Set(), muted: new Set(), restrictedBy: new Set() });
});

it("checks origin, viewer, type, byte cap, one exact switch and lowercase UUID before saving", async () => {
  const settings = true,
    body = '{"played":false}';
  for (const from of [null, "https://other.test"]) await call(403, { settings, from, user: null });
  await call(401, { settings, user: null, type: "text/plain" });
  await call(415, { settings, type: "text/plain", length: "9000" });
  await call(413, { settings, length: "8193" });
  await call(413, { settings, body: "é".repeat(4097) });
  for (const bad of [
    "null",
    "[]",
    "{",
    "{}",
    '{"playing":0}',
    '{"earned":"true"}',
    '{"played":true,"earned":true}',
    '{"on":true}',
  ])
    await call(400, { settings, body: bad });
  for (const id of [null, "bad", "AAAAAAAA-aaaa-aaaa-aaaa-aaaaaaaaaaaa"]) await call(400, { settings, body, id });
});
