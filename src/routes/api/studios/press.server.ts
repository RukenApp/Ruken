import type { RequestEvent } from "@sveltejs/kit";
import type { Viewer } from "../../../features/accounts/accounts.ts";
import { empty, fieldsOf } from "../../../features/actions/actions.ts";
import { mayPress, studiosOpen } from "../../../features/studios/studios.ts";
import { privately } from "../../../lib/server/from-here.ts";

export type Said = { done: true } | { problem: string };

/**
 * One press about a studio's team, by whoever is signed in, whichever studio they work in. Until the owner's date there is no such address in
 * production. Each address asks where the press comes from itself, before this. `press` answers null for fields it doesn't know.
 */
export async function pressed(
  { request, locals }: RequestEvent,
  press: (person: Viewer, fields: Record<string, unknown>) => Promise<Said | null> | null,
): Promise<Response> {
  const response = await answer();
  response.headers.set("cache-control", privately["cache-control"]);
  return response;

  async function answer() {
    if (!studiosOpen(locals.root)) return empty(404);
    if (!locals.person) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    if (!(await mayPress(locals.person.userId))) return Response.json({ problem: "many" });
    const said = await press(locals.person, fields);
    return said ? Response.json(said) : empty(400);
  }
}
/** Nothing but these fields, and each of them text. */
export const texts = <K extends string>(fields: Record<string, unknown>, ...names: K[]): Record<K, string> | null =>
  Object.keys(fields).length === names.length &&
  names.every(name => typeof fields[name] === "string" && (fields[name] as string).length <= 200)
    ? (fields as Record<K, string>)
    : null;
