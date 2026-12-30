import { expect, it } from "bun:test";
import {
  fromHere,
  fromHerePrivately,
  needsFromHere,
  notFromElsewhere,
  notFromElsewherePrivately,
  signedIn,
  signedInPrivately,
} from "../../../src/lib/server/from-here.ts";

const viewer = { userId: "maya" };
const asked = (origin: string | null, who: unknown = viewer) =>
  ({
    request: new Request("https://ruken.test/api", { headers: origin === null ? {} : { origin } }),
    url: new URL("https://ruken.test/api"),
    locals: { viewer: who },
  }) as never;
const OURS = "https://ruken.test",
  THEIRS = "https://other.test";
/** What a door answers, and whether its handler ran. */
async function through(door: (handler: (...given: unknown[]) => Response) => unknown, event: unknown) {
  let given: unknown[] | null = null;
  const handler = door((...all) => {
    given = all;
    return new Response("done");
  }) as (event: unknown) => Promise<Response>;
  const { status, headers } = await handler(event);
  return { status, kept: headers.get("cache-control"), given: given as unknown[] | null };
}

it.each([
  ["", fromHere, notFromElsewhere, signedIn, "no-store"],
  ["privately", fromHerePrivately, notFromElsewherePrivately, signedInPrivately, "private, no-store"],
] as const)("lets in only what each door is for %s", async (_, own, read, person, kept) => {
  const refused = (status: number) => ({ status, kept, given: null });
  for (const origin of [THEIRS, "null", "http://ruken.test", null]) {
    expect(await through(own as never, asked(origin))).toEqual(refused(403));
    // Where it came from is settled before who is asking.
    expect(await through(person as never, asked(origin, null))).toEqual(refused(403));
    if (origin !== null) expect(await through(read as never, asked(origin))).toEqual(refused(403));
  }
  for (const [door, origin] of [
    [own, OURS],
    [read, OURS],
    [read, null],
  ] as const) {
    const event = asked(origin, null);
    expect(await through(door as never, event)).toMatchObject({ status: 200, given: [event] });
  }
  expect(await through(person as never, asked(OURS, null))).toEqual(refused(401));
  const event = asked(OURS);
  expect((await through(person as never, event)).given).toEqual([event, viewer]);
});

it("stops a form's action with an error page", () => {
  expect(() => needsFromHere(asked(OURS))).not.toThrow();
  for (const origin of [THEIRS, null])
    expect(() => needsFromHere(asked(origin))).toThrow(expect.objectContaining({ status: 403 }));
});
