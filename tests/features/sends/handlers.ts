import { expect } from "bun:test";
import { GET as friends } from "../../../src/routes/api/friends/+server.ts";
import { POST as talkSend } from "../../../src/routes/api/talks/[talk=id]/sends/+server.ts";
import { POST as send } from "../../../src/routes/api/sends/+server.ts";
import { POST as remove } from "../../../src/routes/api/your-turn/remove/+server.ts";
import { POST as seen } from "../../../src/routes/api/your-turn/seen/+server.ts";
import { address, key } from "../actions/handlers.ts";

const handlers = { friends, talkSend, send, remove, seen };
export const rules = async () => ({ rules: [{ name: "test", rule: { max: 60, windowMs: 3600000 } }] });

export async function call(
  action: keyof typeof handlers,
  status: number,
  {
    origin = address,
    userId = "seed-member-two",
    ageBand = "adult",
    sendLimits = rules,
    talk = "seedtalkorbitpinned00000",
    body,
    type = "application/json",
    id = action === "talkSend" || action === "send" || action === "remove" ? key() : "",
  }: {
    talk?: string;
    origin?: string;
    userId?: string;
    ageBand?: string;
    sendLimits?: typeof rules;
    id?: string;
    body?: object | string;
    type?: string;
  } = {},
) {
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (id) headers.set("Idempotency-Key", id);
  if (body && type) headers.set("content-type", type);
  const url = new URL(address);
  const request = new Request(url, {
    method: action === "friends" ? "GET" : "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  const response = await handlers[action]({
    request,
    url,
    params: { talk },
    locals: {
      viewer: userId ? { userId, ageBand } : null,
      root: { sendLimits },
    },
  } as never);
  expect(response.status, action).toBe(status);
  expect(response.headers.get("cache-control")).toBe(action === "talkSend" ? "private, no-store" : "no-store");
  if (status !== 200) expect(await response.text()).toBe("");
  if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  return response;
}
