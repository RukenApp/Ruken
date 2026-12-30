import { expect } from "bun:test";
import { PUT as mark } from "../../../src/routes/api/games/[slug]/marks/[kind]/+server.ts";
import { PUT as game } from "../../../src/routes/api/games/[slug]/follow/+server.ts";
import { PUT as maker } from "../../../src/routes/api/makers/[handle]/follow/+server.ts";
import { PUT as wishlist } from "../../../src/routes/api/games/[slug]/wishlist/+server.ts";
import { GET as card } from "../../../src/routes/api/games/[slug]/taste/+server.ts";
import { PUT as taste } from "../../../src/routes/api/taste/+server.ts";
import { PUT as learning } from "../../../src/routes/api/me/feed/learning/+server.ts";
import { POST as fresh } from "../../../src/routes/api/me/feed/fresh/+server.ts";
import { DELETE as chip } from "../../../src/routes/api/me/feed/chips/[chip=id]/+server.ts";
import { POST as undo } from "../../../src/routes/api/commands/[id]/undo/+server.ts";
import { POST as sweep } from "../../../src/routes/jobs/sweep-commands/+server.ts";

const handlers = { mark, game, maker, wishlist, card, taste, learning, fresh, chip, undo, sweep };
export type Action = keyof typeof handlers;
export const writes = ["mark", "game", "maker", "wishlist", "taste", "learning", "fresh", "chip", "undo"] as const;
export const address = "https://example.test";
let next = 0;
export const key = () => "aaaabbbb-cccc-dddd-eeee-" + String(++next).padStart(12, "0");

interface Options {
  userId?: string | null;
  ageBand?: string;
  params?: Record<string, string>;
  body?: string | object;
  id?: string | null;
  origin?: string | null;
  type?: string | null;
  auth?: boolean;
}

export async function call(action: Action, status: number, options: Options = {}) {
  const {
    userId = "seed-member-two",
    ageBand = "adult",
    params = {},
    type = "application/json",
    origin = address,
    id = action === "undo" ? null : key(),
  } = options;
  const method =
    action === "card"
      ? "GET"
      : action === "chip"
        ? "DELETE"
        : ["fresh", "undo", "sweep"].includes(action)
          ? "POST"
          : "PUT";
  const headers = new Headers();
  if (origin) headers.set("origin", origin);
  if (id) headers.set("Idempotency-Key", id);
  if (options.auth) headers.set("authorization", "Bearer example");
  const input =
    options.body ??
    (action === "taste"
      ? { game: "test-orbit-hop", kind: "game", direction: "more" }
      : method === "PUT"
        ? { on: true }
        : undefined);
  if (input && type) headers.set("content-type", type);
  const url = new URL(address);
  const request = new Request(url, {
    method,
    headers,
    body: typeof input === "string" ? input : JSON.stringify(input),
  });
  const result = await handlers[action]({
    request,
    url,
    locals: { viewer: userId && { userId, ageBand }, root: { auth: {}, jobs: { secret: "example" } } },
    params: { slug: "test-orbit-hop", handle: "test-pixel", kind: "like", chip: "a".repeat(24), id: key(), ...params },
  } as never);
  expect(result.status, action).toBe(status);
  expect(result.headers.get("cache-control")).toBe("no-store");
  if (status !== 200) expect(await result.text()).toBe("");
  if (method === "DELETE" || action === "undo") expect(request.bodyUsed).toBe(false);
  return result;
}
