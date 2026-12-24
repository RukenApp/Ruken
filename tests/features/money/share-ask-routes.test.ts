import { expect, it } from "bun:test";
import { PUT } from "../../../src/routes/api/money/shares/[ask=id]/+server.ts";

// Nothing here has a database: a press that is refused must be refused before it could ask for one.
const origin = "https://test.ruken.invalid";
async function press({ from = origin, viewer = { userId: "leo" } as object | null, body = '{"answer":"yes"}', type = "application/json" }) {
  const url = new URL("/api/money/shares/" + "a".repeat(24), origin);
  const request = new Request(url, { method: "PUT", headers: { origin: from, "content-type": type }, body });
  const response = await PUT({ request, url, params: { ask: "a".repeat(24) }, locals: { viewer } } as never);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.status;
}

it("checks the origin, who answers and what they send before it looks for the ask", async () => {
  expect(await press({ from: "https://other.invalid" })).toBe(403);
  expect(await press({ viewer: null })).toBe(401);
  expect(await press({ type: "text/plain" })).toBe(415);
  expect(await press({ body: JSON.stringify({ answer: "yes", more: "x".repeat(9000) }) })).toBe(413);
  for (const body of ["{", "[]", "{}", '{"answer":"maybe"}', '{"answer":true}', '{"answer":["yes"]}', '{"answer":"yes","percent":90}']) expect(await press({ body }), body).toBe(400);
});
