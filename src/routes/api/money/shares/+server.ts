import type { RequestHandler } from "./$types";
import { empty, fieldsOf } from "../../../../features/actions/actions.ts";
import { askForShares, sharesOpen, takeShareChange, type WantedShare } from "../../../../features/money/money.ts";

const noStore = { "cache-control": "private, no-store" };

/** The lines of the form, when they are nothing but addresses and percents. What is wrong with those is for the ask itself to say. */
function wantedOf(people: unknown): WantedShare[] | null {
  if (!Array.isArray(people)) return null;
  const lines = people.map((line: unknown) => {
    const { handle, percent, ...more } = (line ?? {}) as Record<string, unknown>;
    return (handle === null || typeof handle === "string") && typeof percent === "number" && !Object.keys(more).length
      ? { handle, percent }
      : null;
  });
  return lines.includes(null) ? null : (lines as WantedShare[]);
}

/**
 * A maker asks everyone in the old shares or the new. `instead` is their open ask, when they change one, and `agreed` the ask that the
 * newest agreed shares came from, both as their page knew them. Until the owner's date there is
 * no such address in production, whoever asks. `open` names the ask that they have to look at first.
 */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;

  async function answer() {
    if (!sharesOpen(locals.root)) return empty(404);
    if (!locals.viewer) return empty(locals.held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const { people, instead, agreed, ...more } = fields,
      wanted = wantedOf(people);
    if (
      !wanted ||
      (instead !== null && typeof instead !== "string") ||
      (agreed !== null && typeof agreed !== "string") ||
      Object.keys(more).length
    )
      return empty(400);
    const { userId } = locals.viewer;
    if (!(await takeShareChange(userId)).allowed) return Response.json({ outcome: "many" });
    const said = await askForShares(userId, wanted, undefined, instead, agreed);
    if ("asked" in said) return Response.json({ outcome: "asked", id: said.asked });
    if (said.problem === "missing") return empty(404);
    const { problem, ...about } = said;
    return Response.json({ outcome: problem, ...about });
  }
};
