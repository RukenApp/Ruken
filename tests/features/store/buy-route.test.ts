import { expect, it } from "bun:test";
import { readBuy } from "../../../src/features/store/buying.ts";
import { POST } from "../../../src/routes/api/extras/[extra=id]/buy/+server.ts";

const origin = "https://test.ruken.invalid",
  url = new URL("/api/extras/a00000000000000000000000/buy", origin);
const good = { method: "card", token: "fake-card", version: 1 };

async function send({
  from = origin,
  production = false,
  viewer = { userId: "test" } as unknown,
  body = JSON.stringify(good),
  type = "application/json",
} = {}) {
  const request = new Request(url, { method: "POST", headers: { origin: from, "content-type": type }, body });
  const response = await POST({
    request,
    url,
    params: { extra: "a".padEnd(24, "0") },
    locals: { viewer, root: { auth: { production } } },
  } as unknown as Parameters<typeof POST>[0]);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.status;
}

it("checks the origin, that buying is open, who asks and what they send, before it reads anything", async () => {
  expect(await send({ from: "https://other.invalid" })).toBe(403);
  // Production sells nothing, and its answer is the same to everyone.
  for (const viewer of [null, { userId: "test" }]) expect(await send({ production: true, viewer })).toBe(404);
  expect(await send({ viewer: null })).toBe(401);
  expect(await send({ type: "text/plain" })).toBe(415);
  expect(await send({ body: JSON.stringify({ ...good, token: "x".repeat(9000) }) })).toBe(413);
  expect(await send({ body: "{" })).toBe(400);
  expect(await send({ body: JSON.stringify({ ...good, priceCents: 1 }) })).toBe(400);
});

it("takes a way to pay and a version, and nothing that names a price", () => {
  expect(readBuy(good)).toEqual({ method: "card", token: "fake-card", version: 1 });
  for (const method of ["apple_pay", "google_pay", "crypto"])
    expect(readBuy({ method, version: 3 })).toEqual({ method, version: 3 } as never);
  for (const wrong of [
    {},
    { ...good, method: "cash" },
    { ...good, token: 1 },
    { ...good, version: 0 },
    { ...good, version: 1.5 },
    { ...good, version: "1" },
    { ...good, price: 1 },
  ])
    expect(readBuy(wrong), JSON.stringify(wrong)).toBeNull();
});
