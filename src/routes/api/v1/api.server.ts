import { match } from "../../../params/id.ts";
import type { RequestEvent } from "@sveltejs/kit";
import { accountsOf, COMPUTER_WORDS, scopedTeams, teamsOf, validHandle } from "../../../features/accounts/accounts.ts";
import { GameError, isCode, slugProblem, uploadBytes, checkedLength } from "../../../features/games/games.ts";
import { actingAt, handOf, historyOpen, keyMay } from "../../../features/studios/studios.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
import { pickHelperWords } from "../../../lib/words/helpers/index.ts";
import { pickSellingWords } from "../../../lib/words/selling/index.ts";

const JSON_MAX_BYTES = 20_000;
// Both tables use CUID2. The preview seed supplies stable link and post IDs.
const itemId =
  /^(?:[a-z][a-z0-9]{23}|seed-link-(?:link|social|game_elsewhere)|seed-update-(?:waiting|[a-z2-7]{10}-[0-9]+))$/;

/** An answer that ends the request from deep inside a helper: `maker` throws a 401 or a 429 as one. */
export class Answered extends Error {
  readonly response: Response;
  constructor(response: Response) {
    super(`answered ${String(response.status)}`);
    this.name = "Answered";
    this.response = response;
  }
}

/** What each part of an address has to look like. A part that isn't here can be anything, and its own endpoint looks at it. */
const SHAPES: Record<string, (value: string, all: Partial<Record<string, string>>) => boolean> = {
  game: value => !slugProblem(value),
  slug: value => !slugProblem(value),
  shape: value => value === "upright" || value === "wide",
  part: value => ["age", "upright", "wide"].includes(value),
  n: (value, { shape }) => (shape ? /^[0-4]$/ : /^[0-9]$/).test(value),
  handle: validHandle,
  review: value => !!match(value),
  thread: value => !!match(value),
  message: value => !!match(value),
  talk: value => !!match(value),
  id: value => itemId.test(value),
};
const fits = (name: string, value: string, all: Partial<Record<string, string>>) =>
  !Object.hasOwn(SHAPES, name) || SHAPES[name]!(value, all);

/**
 * Wraps an endpoint so an `Answered` thrown from inside it (a 401 from `maker`, a 429) is the answer, and anything else that
 * goes wrong is a plain-words 500 that carries no detail: never a request header, never the key.
 */
export function api<Event extends RequestEvent>(handler: (event: Event) => Promise<Response>) {
  return async (event: Event): Promise<Response> => {
    let response: Response;
    try {
      // Reject malformed path parameters before even looking up a computer key.
      const { code } = event.params;
      if (
        !Object.entries(event.params).every(([name, value]) => value === undefined || fits(name, value, event.params))
      )
        throw new GameError("We can't find that game.", 404);
      if (code !== undefined && !isCode(code)) throw new GameError(pickSellingWords("en").wrong.code, 404);
      response = await handler(event);
    } catch (thrown) {
      if (thrown instanceof Answered) response = thrown.response;
      else if (thrown instanceof GameError) response = gameProblem(thrown);
      else {
        console.error(
          `api ${event.request.method} ${event.url.pathname} failed: ${thrown instanceof Error ? thrown.name : "unknown"}`,
        );
        response = problem(500, "Something went wrong on our side. Try again in a moment.");
      }
    }
    const answer = new Response(response.body, response);
    if (answer.headers.get("cache-control") !== "private, no-store") answer.headers.set("cache-control", "no-store");
    return answer;
  };
}

/** An answer with a problem in plain words. */
export function problem(status: number, words: string): Response {
  return Response.json({ problem: words }, { status });
}

export function gameProblem(error: GameError, detail: object = {}) {
  return Response.json({ problem: error.message, ...detail }, { status: error.status });
}

/**
 * What an answer adds when a game's maker must first say it is theirs. The command line asks them, and sends their yes. One from before the
 * question shows only the words, so those say what to do.
 */
export function mineProblem(error: GameError) {
  const { ask, needed } = pickMakerWords("en").studio.theirs;
  if (error.message !== needed) return null;
  return Response.json(
    {
      problem: needed + " Do it on ruken.io/make, or get the newest command line: npx @ruken/cli@latest",
      mine: { ask },
    },
    { status: error.status },
  );
}

export async function countUpload({ service, userId }: Awaited<ReturnType<typeof maker>>) {
  if (!(await service.uploadAllowed(userId))) throw new Answered(problem(429, "Wait a minute and try again."));
}

export async function maker(event: RequestEvent) {
  const service = accountsOf(event.locals.root);
  const caller = await service.readKey(event.request.headers.get("authorization"));
  if (!caller) throw new Answered(problem(401, COMPUTER_WORDS.signInAgain));
  if (!(await service.allowed(caller.userId))) {
    const response = problem(429, "Wait a minute and try again.");
    response.headers.set("retry-after", "60");
    throw new Answered(response);
  }
  // Commands with no input still send an empty JSON object. Bound those bodies too.
  const { request, url } = event;
  if (
    request.body &&
    (request.method === "DELETE" ||
      url.pathname === "/api/v1/agreement" ||
      (url.pathname === "/api/v1/page" && request.method === "PUT") ||
      /^\/api\/v1\/games\/[^/]+\/(send|picks\/[^/]+\/send|new-version|take-off|put-back|zip\/[^/]+)$/.test(
        url.pathname,
      ))
  )
    checkedLength(request, JSON_MAX_BYTES, () => "That answer is too long.");
  // At the addresses for games and pages they act for a studio, as on the site: the one that made the game, or the one they work in now.
  const all = await teamsOf(caller.userId, service.clock),
    { cli } = pickStudiosWords("en"),
    { scope } = caller,
    own = scope?.makerId === caller.userId;
  // A key with a role acts for one maker alone, and never does more there than its person may now.
  const teams = scope
    ? historyOpen(event.locals.root)
      ? scopedTeams(all, { id: caller.userId, name: "", handle: null }, scope)
      : []
    : all;
  const at = { route: event.route?.id ?? "", method: request.method, slug: event.params.game };
  const team = await actingAt(teams, at);
  if (team === "refused")
    throw new Answered(problem(403, teams.some(one => one.role === "edit") ? cli.ownerOnly : cli.numbersOnly));
  // What a role doesn't reach isn't done as its person instead, which is how it goes without one.
  if (scope && !team && !keyMay(at, teams[0], own)) throw new Answered(problem(403, pickHelperWords("en").cli.no));
  return {
    service,
    ...caller,
    userId: team?.id ?? caller.userId,
    personId: caller.userId,
    hand: handOf(caller.userId, team, scope?.name),
    /** The studios they may act for with this key. */ teams: teams.filter(one => one.id !== caller.userId),
  };
}

export async function upload(event: RequestEvent, caller: Awaited<ReturnType<typeof maker>>, limit: number) {
  checkedLength(event.request, limit, () => "That file is too big.");
  await countUpload(caller);
  return event.request;
}

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const bytes = await uploadBytes(request, JSON_MAX_BYTES, () => "That answer is too long.");
  try {
    const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
