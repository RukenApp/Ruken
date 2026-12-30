type RequestOptions = { method: "PUT" | "POST" | "PATCH" | "DELETE"; id?: string; body?: object };

/**
 * Sends one change to the server. `id` is its receipt: the same one sent twice is done once. `request` is how it is sent:
 * `timedFetch` gives up when the wait budget is over.
 */
export function send(path: string, { method, id, body }: RequestOptions, request = fetch) {
  const headers = new Headers();
  if (id !== undefined) headers.set("Idempotency-Key", id);
  if (body !== undefined) headers.set("content-type", "application/json");
  return request(path, { method, headers, body: JSON.stringify(body) });
}
