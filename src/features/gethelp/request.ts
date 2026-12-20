export function send(path: string, body: object, id = crypto.randomUUID()) {
  return fetch("/api/" + path, { method: path.endsWith("/state") ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": id }, body: JSON.stringify(body) });
}

export async function destination(response: Response): Promise<string> {
  const { thread } = await response.json();
  if (typeof thread !== "string" || !/^[a-z][a-z0-9]{23}$/.test(thread)) throw new Error();
  return thread;
}
