import type { RequestEvent } from "@sveltejs/kit";
import { noticesOf, noticesOpen, pickNotice, readPick } from "../../../../features/notices/notices.ts";
import { pickNoticesWords } from "../../../../lib/words/notices/index.ts";
import { sells } from "../../../studio/notices/notices.server.ts";
import { Answered, api, maker, problem, readJson } from "../api.server.ts";

const { cli, kinds } = pickNoticesWords("en");

/** Who asks, always for themselves, whichever studio they work in. */
async function person(event: RequestEvent) {
  if (!noticesOpen(event.locals.root)) throw new Answered(problem(404, cli.missing));
  const { service, personId } = await maker(event);
  if ((await service.ageBandOf(personId)) !== "adult") throw new Answered(problem(403, cli.young));
  return personId;
}
async function list(event: RequestEvent, userId: string) {
  const { on, offered, email } = await noticesOf(userId, {
    sells: sells(event.locals),
    hides: event.locals.root.hides,
  });
  if (!email) return problem(409, cli.noEmail);
  return Response.json({ email, notices: offered.map(kind => ({ kind, title: kinds[kind], on: on[kind] })) });
}

export const GET = api(async event => list(event, await person(event)));

export const PUT = api(async event => {
  const userId = await person(event),
    pick = readPick((await readJson(event.request)) ?? {});
  if (!pick) return problem(400, cli.pick);
  // Without an email there is nothing to pick yet, and it says so before it saves.
  if (!(await noticesOf(userId, { sells: false })).email) return problem(409, cli.noEmail);
  const said = await pickNotice({ userId, ageBand: "adult" }, crypto.randomUUID(), pick);
  if (typeof said === "number") return problem(said, cli.missing);
  return "limited" in said ? problem(429, "Wait a minute and try again.") : list(event, userId);
});
