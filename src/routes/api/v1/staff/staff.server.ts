import { isHttpError, type RequestEvent } from "@sveltejs/kit";
import { isStaffAccount, noStore, staffDoor, type Pressed, type Typed } from "../../../../features/staff/staff.ts";
import { pickStaffWords } from "../../../../lib/words/staff/index.ts";
import { Answered, api, problem, readJson } from "../api.server.ts";
import { signedIn } from "../player/player.server.ts";

const { terminal: t, shell } = pickStaffWords("en");
const plain: Record<number, string> = { 400: t.unread, 404: t.missing, 409: t.changed, 429: shell.limited };
/** Where the six numbers come in: a header, so no address and no body keeps them. */
const CODE = "x-ruken-code";

/**
 * One staff command from a computer that carries its person's own key. The key alone opens nothing here: every command brings six numbers
 * from their code app, and what it opens is over with the command. Somebody who isn't staff finds no such address, code or not.
 */
async function typed<T>(
  event: RequestEvent,
  run: (event: Typed, fields: Record<string, unknown>) => Promise<T>,
): Promise<T> {
  const { viewer, keyId } = await signedIn(event),
    { locals, params, request, url } = event;
  if (!(await isStaffAccount(viewer.userId))) throw new Answered(problem(404, t.missing));
  const code = request.headers.get(CODE) ?? "";
  if (!/^\d{6}$/.test(code)) throw new Answered(problem(403, t.code));
  // Read before the code is used up, so words that can't be read cost nobody their six numbers.
  const fields = request.method === "GET" ? {} : await readJson(request);
  if (!fields) throw new Answered(problem(400, t.unread));
  const told = await staffDoor(locals.root).once({ userId: viewer.userId, sessionId: keyId }, code, staff =>
    run({ params, request, url, locals: { ...locals, viewer, person: viewer, staff } }, fields),
  );
  if ("no" in told)
    throw new Answered(problem(403, told.no === "locked" ? t.locked : told.no === "wrong" ? t.code : t.refused));
  return told.done;
}

const asStaff = (run: (event: RequestEvent) => Promise<Response>) =>
  api(async (event: RequestEvent) => {
    try {
      return await run(event);
    } catch (cause) {
      // The staff pages refuse with a page. What they say about it goes to the terminal, but never which thing isn't there.
      if (isHttpError(cause))
        return problem(
          cause.status,
          cause.status === 404 && cause.body.message !== t.gone ? t.missing : cause.body.message,
        );
      throw cause;
    }
  });

/** Something to read. */
export const opens = (read: (event: Typed) => Promise<object>) =>
  asStaff(async event => Response.json(await typed(event, read), { headers: noStore }));
/** A decision. */
export const decides = (press: (event: Typed, fields: Record<string, unknown>) => Promise<Pressed>) =>
  asStaff(async event => {
    const done = await typed(event, press);
    if (!(done instanceof Response)) return Response.json(done);
    const said = (await done.json().catch(() => null)) as { says?: unknown } | null,
      answer = problem(done.status, typeof said?.says === "string" ? said.says : (plain[done.status] ?? shell.nogo));
    const wait = done.headers.get("retry-after");
    if (wait) answer.headers.set("retry-after", wait);
    return answer;
  });
