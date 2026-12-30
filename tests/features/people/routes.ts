import { PUT as friends } from "../../../src/routes/api/people/friends-see/+server.ts";
import { expect } from "bun:test";
import { PUT } from "../../../src/routes/api/people/[handle]/[kind=limit]/+server.ts";
import { GET } from "../../../src/routes/api/people/limits/+server.ts";

export const origin = "https://example.test";
export async function call(
  status: number,
  options: {
    settings?: boolean;
    query?: string;
    user?: string | null;
    handle?: string;
    kind?: string;
    from?: string | null;
    id?: string | null;
    body?: string;
    type?: string;
    length?: string;
  } = {},
) {
  const {
    query,
    user = "viewer",
    handle = "target",
    kind = "mute",
    from = origin,
    id = crypto.randomUUID(),
    body = '{"on":true}',
    type = "application/json",
    length,
  } = options;
  const read = query !== undefined;
  const url = new URL(
    options.settings
      ? "/api/people/friends-see"
      : read
        ? "/api/people/limits?" + query
        : "/api/people/" + handle + "/" + kind,
    origin,
  );
  const headers = new Headers({ "content-type": type });
  if (from !== null) headers.set("origin", from);
  if (id !== null) headers.set("idempotency-key", id);
  if (length) headers.set("content-length", length);
  const request = new Request(url, { method: read ? "GET" : "PUT", headers, body: read ? undefined : body });
  const viewer = user ? { userId: user, ageBand: "adult" } : null;
  const response = await (options.settings ? friends : read ? GET : PUT)({
    request,
    url,
    params: { handle, kind },
    locals: { viewer, root: { auth: { production: false } } },
  } as never);
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  if (status === 429) expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
  if (!response.ok) expect(await response.text()).toBe("");
  return response;
}
