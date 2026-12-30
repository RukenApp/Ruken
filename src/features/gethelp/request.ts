export function send(path: string, body: object, id = crypto.randomUUID()) {
  return fetch("/api/" + path, {
    method: path.endsWith("/state") ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": id },
    body: JSON.stringify(body),
  });
}

export async function destination(response: Response): Promise<string> {
  const { thread } = await response.json();
  if (typeof thread !== "string" || !/^[a-z][a-z0-9]{23}$/.test(thread)) throw new Error();
  return thread;
}

/** What the server answered when it wasn't a yes. */
export class Refused extends Error {
  constructor(readonly status: number) {
    super();
  }
}

export function retryableSend() {
  let previous: { body: string; key: ReturnType<typeof crypto.randomUUID> } | undefined;
  return async (path: string, payload: object) => {
    const body = JSON.stringify([path, payload]);
    if (previous?.body !== body) previous = { body, key: crypto.randomUUID() };
    const response = await send(path, payload, previous.key);
    if (response.ok || response.status === 409) previous = undefined;
    if (!response.ok) throw new Refused(response.status);
    return response;
  };
}
