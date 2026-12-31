import type { RequestEvent } from "@sveltejs/kit";
import { COMPUTER_WORDS, keyPlays, type Viewer } from "../../../../features/accounts/accounts.ts";
import { playsAll } from "../../../../features/membership/membership.ts";
import { Answered, api, maker, problem, readJson } from "../api.server.ts";

/** Why an answer was no, where the number alone would leave someone guessing. */
export const refusals = {
  own: "You can't do that to something of your own.",
  ask: "You can't ask the maker of this game a question.",
  ownGame: "That's your own game.",
  self: "That's you.",
  limit: "Nobody can be restricted any more. Mute or block them instead.",
  most: "That's the most people you can do this to. Take someone off the list first.",
  friends: "You can only send things to your friends. See who they are: npx @ruken/cli friends",
  review: "You can review a game once you've played it for a while, and not one of your own.",
  talk: "You can join in once you've played this game.",
  closed: "This talk is closed.",
  out: "You can only add a game that isn't out yet.",
  parent: "You can turn this on once a parent says yes. Ask them on ruken.io/me/feed.",
  learning: "Your feed isn't learning what you like. Turn it on first: npx @ruken/cli settings learning on",
} as const;

const plain: Record<number, string> = {
  400: "Check what you entered and try again.",
  401: COMPUTER_WORDS.signInAgain,
  403: "You can't do that.",
  404: "We can't find that.",
  409: "That changed while you were busy. Try again.",
  413: "That's too long.",
  429: "Please wait and try again.",
};

/** The person a computer's own key is for, signed in as on the site, and the key. A key with a role never gets here (`keyMay`). */
export async function signedIn(event: RequestEvent) {
  const { service, personId, keyId, letInAt, scope } = await maker(event);
  if (scope || !keyPlays(event.locals.root.auth.production, letInAt))
    throw new Answered(problem(403, COMPUTER_WORDS.letInAgain));
  const person = await service.playerOf(personId, keyId);
  if (!person) throw new Answered(problem(401, COMPUTER_WORDS.signInAgain));
  const viewer: Viewer = { ...person, isMember: playsAll(event.locals.root, person.membership) };
  return { viewer, keyId };
}

/**
 * What a computer asks for its person as a player. It runs the site's own address with that person signed in, so each rule and limit is the
 * site's, and says a refusal in words.
 */
export function asPlayer(
  run: (event: never) => Response | Promise<Response>,
  says: Partial<Record<number, string>> = {},
) {
  return api(async (event: RequestEvent) => {
    const { viewer } = await signedIn(event),
      { locals, url } = event;
    // The site refuses a press from another page. A key is no cookie, so no other page can send one.
    const headers = new Headers(event.request.headers);
    headers.set("origin", url.origin);
    headers.delete("authorization");
    const request = new Request(event.request, { headers });
    const response = await run({ ...event, request, locals: { ...locals, viewer, person: viewer } } as never);
    if (response.ok) return response.status === 204 ? Response.json({}) : response;
    const answer = problem(
      response.status,
      says[response.status] ?? plain[response.status] ?? "Something went wrong on our side. Try again in a moment.",
    );
    const wait = response.headers.get("retry-after");
    if (wait) answer.headers.set("retry-after", wait);
    return answer;
  });
}

type Asked = RequestEvent & { locals: { viewer: Viewer } };
/** Something only the terminal reads, or null when it isn't there for them. */
export const reads = (read: (event: Asked) => Promise<object | null>, missing?: string) =>
  asPlayer(
    async (event: Asked) => {
      const told = await read(event);
      return told
        ? Response.json(told, { headers: { "cache-control": "private, no-store" } })
        : problem(404, missing ?? plain[404]!);
    },
    { 404: missing },
  );
/** Something only the terminal changes. Null is an answer that can't be read. */
export const saves = (save: (event: Asked, fields: Record<string, unknown>) => Promise<boolean | null>) =>
  asPlayer(async (event: Asked) => {
    const fields = await readJson(event.request);
    const saved = fields && (await save(event, fields));
    return saved === null ? problem(400, plain[400]!) : saved ? Response.json({}) : problem(404, plain[404]!);
  });
