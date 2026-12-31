import type { RequestHandler } from "./$types";
import { fieldsOf, keyed } from "../../../features/actions/actions.ts";
import { readLetter, takeLetter } from "../../../features/letters/letters.ts";
import { empty, fromHere } from "../../../lib/server/from-here.ts";

/** The longest message, in the letters that take the most room. */
const MOST = 65_536;

/** A message from anyone, signed in or not. */
export const POST: RequestHandler = fromHere(async ({ request, locals, getClientAddress }) => {
  const fields = await fieldsOf(request, MOST);
  if (fields instanceof Response) return fields;
  const letter = readLetter(fields);
  if (!letter) return empty(400);
  let other = false;
  const response = await keyed(request, async id => {
    const taken = await takeLetter(locals.root, letter, id, getClientAddress());
    if (!taken) {
      other = true;
      return { result: {} };
    }
    return "limited" in taken ? taken : { result: taken };
  });
  // Its receipt was another message's, so this one wasn't kept.
  return other ? empty(409) : response;
});
