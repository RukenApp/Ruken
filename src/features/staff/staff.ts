import { reported } from "../gethelp/gethelp.ts";
import { error, json, type RequestEvent } from "@sveltejs/kit";
import { systemClock } from "../../lib/clock.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { createChecks, GAME_PARTS, type Fix } from "../checks/checks.ts";
import { GameError, slugProblem } from "../games/games.ts";
import { reportedPages } from "../profiles/profiles.ts";
import { reportedReviews, reviewCase } from "../reviews/reviews.ts";
import { reportedTalks, postCase } from "../talks/talks.ts";
import type { ReportedPost } from "./views.ts";
import { caseView, revision } from "./case.ts";

const words = pickMakerWords("en").checks;
export const noStore = { "cache-control": "no-store" };
type StaffEvent = Pick<RequestEvent, "locals" | "params">;
type Access = { checks: ReturnType<typeof createChecks>; userId: string; slug: string };

function access({ locals, params }: StaffEvent): Access {
  const slug = params.slug;
  if ((slug !== undefined && slugProblem(slug)) || !locals.viewer) throw new GameError(words.missing, 404);
  return { checks: createChecks(locals.root), userId: locals.viewer.userId, slug: slug ?? "" };
}

export async function staffLoad<T>(event: StaffEvent & Pick<RequestEvent, "setHeaders">, read: (access: Access) => Promise<T>) {
  event.setHeaders(noStore);
  try {
    return await read(access(event));
  } catch (cause) {
    if (cause instanceof GameError) error(cause.status, cause.message);
    throw cause;
  }
}

export async function queue({ checks, userId }: Access) {
  const { waiting, week } = await checks.list(userId);
  return { waiting: waiting.filter(game => !game.decided), week, now: systemClock.epochMs() };
}

export async function reportList({ checks, userId }: Access) {
  const games = (await checks.reports(userId)).map(({ game, name, count }) => ({ game, name, count }));
  const [pages, reviews, talks, help] = await Promise.all([reportedPages(), reportedReviews(userId), reportedTalks(userId), reported(userId)]);
  if (!reviews || !talks || !help) throw new GameError(words.missing, 404);
  return { games, pages, reviews, talks, help };
}

export async function reportedPost(userId: string, kind: string, id: string): Promise<ReportedPost> {
  if (kind === "review" || kind === "answer") {
    const row = await reviewCase(userId, kind, id);
    if (row) return row;
  } else if (kind === "talk" || kind === "reply") {
    const row = await postCase(userId, kind === "talk" ? { talkId: id } : { replyId: id });
    if (row) return {
      kind, id, version: row.version, writer: row.user.name,
      ...("title" in row ? { title: row.title, words: row.body, game: row.game } : { words: row.words, game: row.talk.game }),
      reports: row.reports.map(({ reason, note, changedAt }) => ({ reason, note, at: changedAt.toISOString() })),
    };
  }
  throw new GameError(words.missing, 404);
}

export async function review({ checks, userId, slug }: Access) {
  const game = await checks.gameForReview(userId, slug);
  if (!["live", "waiting", "taken_off", "sent_back"].includes(game.state)) throw new GameError(words.missing, 404);
  return caseView(game, await checks.files(userId, game));
}

export const report = ({ checks, userId, slug }: Access) => checks.reported(userId, slug);

function fixes(parts: unknown) {
  if (!Array.isArray(parts)) throw new GameError(words.tick);
  return parts.map((item: Partial<Fix> | null): Fix => {
    const part = GAME_PARTS.find(key => key === item?.part);
    if (!part || typeof item?.reason !== "string" || (item.note != null && typeof item.note !== "string"))
      throw new GameError(words.reason);
    return { part, reason: item.reason, note: item.note };
  });
}

export async function staffApi(event: StaffEvent & Pick<RequestEvent, "request">, reports: boolean) {
  const reply = (body: unknown, status = 200) => json(body, { status, headers: noStore });
  try {
    const here = access(event);
    const { checks, userId, slug } = here;
    if (event.request.method === "GET") return reply(await (reports ? report(here) : review(here)));
    await checks.requireStaff(userId, reports);
    const body = await event.request.json().catch(() => null);
    if (!body || typeof body.version !== "string") throw new GameError(words.changed, 409);
    const reason = typeof body.reason === "string" ? body.reason : "";
    if (reports) {
      if (body.do !== "leave-up" && body.do !== "take-down") throw new GameError(words.action);
      return reply(await checks.resolveReports(userId, slug, body.version,
        body.do === "leave-up" ? { do: "leave-up" } : { do: "take-down", reason }));
    }
    const game = await checks.gameForReview(userId, slug);
    if (revision(game) !== body.version) throw new GameError(words.changed, 409);
    const seen = game.changedAt?.toISOString();
    switch (body.do) {
      case "look": return reply({ look: (await checks.look(userId, game)).look });
      case "accept": return reply(await checks.decide(userId, game, { do: "accept", seen }));
      case "send-back": return reply(await checks.decide(userId, game, { do: "send-back", parts: fixes(body.parts), seen }));
      case "take-down": return reply(await checks.decide(userId, game, { do: "take-down", reason, seen }));
      default: throw new GameError(words.action);
    }
  } catch (cause) {
    if (cause instanceof GameError) return reply({ says: cause.message }, cause.status);
    throw cause;
  }
}
