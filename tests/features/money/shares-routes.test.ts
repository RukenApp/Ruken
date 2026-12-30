import { expect, it } from "bun:test";
import { POST } from "../../../src/routes/api/money/shares/+server.ts";

// Nothing here has a database: an ask that is refused must be refused before it could look for one.
const origin = "https://test.ruken.invalid";
async function press({
  from = origin,
  viewer = { userId: "maker" } as object | null,
  held = null as object | null,
  body = "{}",
  type = "application/json",
}) {
  const url = new URL("/api/money/shares", origin);
  const request = new Request(url, { method: "POST", headers: { origin: from, "content-type": type }, body });
  const response = await POST({
    request,
    url,
    locals: { viewer, held, root: { auth: { production: false } } },
  } as never);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.status;
}

it("checks the origin, who asks and what they send before anything else", async () => {
  expect(await press({ from: "https://other.invalid" })).toBe(403);
  expect([await press({ viewer: null }), await press({ viewer: null, held: { userId: "maker" } })]).toEqual([401, 403]);
  expect(await press({ type: "text/plain" })).toBe(415);
  expect(
    await press({ body: JSON.stringify({ people: [], instead: null, agreed: null, more: "x".repeat(9000) }) }),
  ).toBe(413);
  const line = { handle: null, percent: 100 };
  const knew = { instead: null, agreed: null };
  for (const body of [
    "{",
    "[]",
    {},
    { people: [line] },
    { people: [line], instead: null },
    { people: line, ...knew },
    { people: [line], ...knew, instead: 1 },
    { people: [line], ...knew, agreed: 1 },
    { people: [line], ...knew, clock: 1 },
    { people: [null], ...knew },
    { people: [{ percent: 100 }], ...knew },
    { people: [{ handle: null, percent: "100" }], ...knew },
    { people: [{ ...line, userId: "leo" }], ...knew },
  ])
    expect(await press({ body: typeof body === "string" ? body : JSON.stringify(body) }), JSON.stringify(body)).toBe(
      400,
    );
});
