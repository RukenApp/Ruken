import { expect, it } from "bun:test";
import { POST } from "../../../src/routes/api/make/[game]/playtesters/invite/+server.ts";

it("guards the private invitation before looking up the game or friend", async () => {
  const url = new URL("https://ruken.test/api/make/test-soon/playtesters/invite");
  async function check(
    status: number,
    body: string,
    {
      origin = url.origin,
      viewer = true,
      game = "test-soon",
      type = "application/json",
      key = String(crypto.randomUUID()),
    } = {},
  ) {
    const headers = { origin, "content-type": type, ...(key && { "Idempotency-Key": key }) };
    const request = new Request(url, { method: "POST", headers, body });
    const response = await POST({ url, request, params: { game }, locals: { viewer } } as never);
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
  await check(403, "", { origin: "", viewer: false });
  await check(403, "", { origin: "https://elsewhere.test" });
  await check(401, "", { viewer: false });
  await check(404, "", { game: "X" });
  await check(415, "{}", { type: "text/plain" });
  await check(413, "é".repeat(4097));
  for (const key of ["", "invalid"]) await check(400, '{"to":"ava"}', { key });
  for (const to of ["Ava", "a va", "@ava", "a".repeat(31)]) await check(400, JSON.stringify({ to }));
  for (const body of ["", "null", "[]", "{}", '{"to":3}', '{"to":""}', '{"to":"ava","more":0}']) await check(400, body);
});
