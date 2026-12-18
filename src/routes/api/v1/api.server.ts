import type { RequestEvent } from "@sveltejs/kit";
import { accountsOf, COMPUTER_WORDS } from "../../../features/accounts/accounts.ts";
const JSON_MAX_BYTES = 20_000;

/** An answer that ends the request from deep inside a helper: `maker` throws a 401 or a 429 as one. */
export class Answered extends Error {
  readonly response: Response;
  constructor(response: Response) {
    super(`answered ${String(response.status)}`);
    this.name = "Answered";
    this.response = response;
  }
}

/**
 * Wraps an endpoint so an `Answered` thrown from inside it (a 401 from `maker`, a 429) is the answer, and anything else that
 * goes wrong is a plain-words 500 that carries no detail: never a request header, never the key.
 */
export function api<Event extends RequestEvent>(handler: (event: Event) => Promise<Response>) {
  return async (event: Event): Promise<Response> => {
    try {
      return await handler(event);
    } catch (thrown) {
      if (thrown instanceof Answered) return thrown.response;
      console.error(
        `api ${event.request.method} ${event.url.pathname} failed: ${thrown instanceof Error ? thrown.name : "unknown"}`,
      );
      return problem(500, "Something went wrong on our side. Try again in a moment.");
    }
  };
}

/** An answer with a problem in plain words. */
export function problem(status: number, words: string): Response {
  return Response.json({ problem: words }, { status });
}

export async function maker(event: RequestEvent) {
  const service = accountsOf(event.locals.root);
  const caller = await service.readKey(event.request.headers.get("authorization"));
  if (!caller) throw new Answered(problem(401, COMPUTER_WORDS.signInAgain));
  if (!await service.allowed(caller.userId)) throw new Answered(problem(429, "Wait a minute and try again."));
  return { service, ...caller };
}

/** A JSON object from the request, or null when the body is not one or is too big. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length > JSON_MAX_BYTES) return null;
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
