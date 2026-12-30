import type { Answer } from "./ports.ts";

export const noStore = { "cache-control": "no-store" };
export const empty = (status: number) => new Response(null, { status, headers: noStore });
export const commandId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MOST_BYTES = 8192;

export function respond(answer: Answer) {
  if (typeof answer === "number") return empty(answer);
  if ("limited" in answer)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(answer.limited) } });
  return Response.json(answer.result, { headers: noStore });
}

export function readSwitch(fields: Record<string, unknown>) {
  return Object.keys(fields).length === 1 && typeof fields.on === "boolean" ? fields.on : null;
}

/** The JSON object a command sends, or the answer that refuses it. Only a form that can hold more than 8,192 bytes says so. */
export async function fieldsOf(request: Request, maxBytes = MOST_BYTES) {
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json")
    return empty(415);
  if (Number(request.headers.get("content-length")) > maxBytes) return empty(413);
  const reader = request.body?.getReader();
  if (!reader) return empty(400);
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > maxBytes) {
        void reader.cancel().catch(() => {});
        return empty(413);
      }
      bytes.set(value, size);
      size += value.length;
    }
    const fields: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) return empty(400);
    return fields as Record<string, unknown>;
  } catch {
    return empty(400);
  } finally {
    reader.releaseLock();
  }
}

export async function keyed(request: Request, run: (id: string) => Promise<Answer>) {
  const id = request.headers.get("Idempotency-Key");
  return id && commandId.test(id) ? respond(await run(id)) : empty(400);
}

export async function command<T>(
  request: Request,
  parse: (fields: Record<string, unknown>) => T | null,
  run: (id: string, fields: T) => Promise<Answer>,
) {
  const fields = await fieldsOf(request);
  if (fields instanceof Response) return fields;
  const input = parse(fields);
  if (input === null) return empty(400);
  return keyed(request, id => run(id, input));
}
