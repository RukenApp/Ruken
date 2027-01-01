import { AS_HEADER } from "./machines/account.ts";

type RequestOptions = { method: "PUT" | "POST" | "PATCH" | "DELETE"; id?: string; body?: object; as?: string };

/**
 * Sends one change to the server. `id` is its receipt: the same one sent twice is done once. `as` is the account the page shows. `request` is how it is sent:
 * `timedFetch` gives up when the wait budget is over.
 */
export function send(path: string, { method, id, body, as }: RequestOptions, request = fetch) {
  const headers = new Headers();
  if (id !== undefined) headers.set("Idempotency-Key", id);
  if (as !== undefined) headers.set(AS_HEADER, as);
  if (body !== undefined) headers.set("content-type", "application/json");
  return request(path, { method, headers, body: JSON.stringify(body) });
}
