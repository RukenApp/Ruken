import { empty, fieldsOf } from "../../../features/actions/actions.ts";
import { moneyOn, payWays, type Payer } from "../../../features/money/money.ts";

// What every press about how someone is paid shares. `payWays` holds the limits and asks for the proof.

type Fields = Record<string, unknown>;

/** The text of these names, when the press sent those and nothing else. */
export function texts<K extends string>(fields: Fields, ...names: K[]) {
  return Object.keys(fields).length === names.length && names.every(name => typeof fields[name] === "string")
    ? (fields as Record<K, string>)
    : null;
}

/** While nobody can be paid, this is like any address that doesn't exist, whoever asks. */
export async function press<T>(
  request: Request,
  { root, viewer, held }: App.Locals,
  read: (fields: Fields) => T | null,
  work: (ways: ReturnType<typeof payWays>, who: Payer, said: T) => Promise<{ outcome: string }>,
) {
  const response = await answer();
  response.headers.set("cache-control", "private, no-store");
  return response;

  async function answer() {
    if (!moneyOn(root)) return empty(404);
    if (!viewer) return empty(held ? 403 : 401);
    const fields = await fieldsOf(request);
    if (fields instanceof Response) return fields;
    const said = read(fields);
    if (said === null) return empty(400);
    const { userId, sessionId } = viewer;
    return Response.json(await work(payWays(root), { userId, sessionId }, said));
  }
}
