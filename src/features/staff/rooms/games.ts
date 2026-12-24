import { systemClock } from "../../../lib/clock.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { GAME_PARTS, NOTE_LETTERS, type Fix } from "../../checks/checks.ts";
import { recordLines } from "../../record/record.ts";
import { GameError } from "../../games/games.ts";
import { caseView, revision } from "../case.ts";
import { sentAt, withWords } from "../repository.ts";
import { findingFor, seriousFirst } from "./ai.ts";
import { mayLock } from "./child-safety.ts";
import { ownFor, pressOf, restOf, TAKES_DOWN, tooMany } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";
import type { Review } from "../views.ts";

const words = pickMakerWords("en").checks;

export async function queue({ checks, userId }: Access) {
  const { waiting, week } = await checks.list(userId);
  const rows = await seriousFirst(waiting.filter(game => !game.decided), game => ({ purpose: "game", kind: "game", id: game.id, since: sentAt(game) }));
  return { waiting: rows.map(({ game, name, maker, kind, since, flagged, seen }) => ({ game, name, maker, kind, since, flagged, seen })), week, now: systemClock.epochMs() };
}

/** The calls on a game that its page names once nothing about it waits. A take-down is one only while the game is off: it may have been put back since. */
const CALLS: Record<string, NonNullable<Review["decision"]>["did"]> =
  { "game.let_in": "gameIn", "game.send_back": "gameBack", "game.take_down": "tookDown", "report.game.take_down": "tookDown" };

export async function review(access: Access) {
  const { checks, userId, slug } = access;
  const game = await checks.gameForReview(userId, slug);
  if (!["live", "waiting", "taken_off", "sent_back"].includes(game.state)) throw new GameError(words.missing, 404);
  const { notCopied, day, ...view } = caseView(game, await checks.files(userId, game)), whose = await checks.whoseGame(userId, slug);
  // Someone who reported the game may still let it in or send it back, but not take it down. For who sent it back it is the other way round.
  const letIn = await ownFor(access, whose.check), down = await ownFor(access, whose.down, TAKES_DOWN);
  const can = { canPlay: view.canPlay && !letIn, waiting: view.waiting && !letIn, canRemove: view.canRemove && !down };
  const rest = notCopied ? "not_copied" as const : can.waiting && view.canRemove ? restOf(down) : can.canRemove && view.waiting && letIn ? letIn === "first_call" ? "let_in_first" as const : "let_in" as const : null;
  const { id, pendingSince, changedAt } = game;
  const waits = pendingSince && !day, asked = waits ? await checks.asked(id) : null;
  // A game somebody asked about waits again as it was, so what the AI found before still holds.
  const ai = waits ? await findingFor(access, { purpose: "game", kind: "game", id, since: asked ? new Date(0) : sentAt({ pendingSince, changedAt }) }) : null;
  const calls = Object.keys(CALLS).filter(action => game.state === "taken_off" || CALLS[action] !== "tookDown");
  const [last] = waits ? [] : (await recordLines({ see: "every", about: { kind: "game", id }, any: { actions: calls } }))!.lines;
  const decision = last ? { did: CALLS[last.action]!, by: { actor: last.actor, actorName: last.actorName }, at: last.at, day: day ?? null } : null;
  const lock = await mayLock(access, whose.down.writer);
  return { ...lock ? await withWords(view) : view, ...can, decision, rest, ai, asked, lock, own: can.waiting || can.canRemove || notCopied ? null : letIn ?? down };
}

function fixes(parts: unknown) {
  if (!Array.isArray(parts)) throw new GameError(words.tick);
  return parts.map((item: Partial<Fix> | null): Fix => {
    const part = GAME_PARTS.find(key => key === item?.part);
    if (!part || typeof item?.reason !== "string" || (item.note != null && typeof item.note !== "string"))
      throw new GameError(words.reason);
    return { part, reason: item.reason, note: item.note };
  });
}

/**
 * The most bytes a call on a game can be: a full note on every part, and the "Take it down" note that may be typed too. JSON
 * writes a letter of any script in 4 bytes or fewer, and in 6 when it has to be escaped. The rest is what any press may be.
 */
export const DECIDE_GAME_BYTES = (GAME_PARTS.length + 1) * NOTE_LETTERS * 6 + 8192;

/** A call on a game waiting to get in. "Play it yourself" is one too, because it opens a session on the game's own address. */
export const decideGame: PressRun = async (access, body) => {
  const { checks, userId, slug } = access, press = pressOf(access, body.do === "take-down" ? TAKES_DOWN : undefined);
  // The features below staff keep their own check of who may do this, and it comes before anything the body says.
  await checks.requireStaff(userId);
  if (typeof body.version !== "string") throw new GameError(words.changed, 409);
  const game = await checks.gameForReview(userId, slug);
  if (revision(game) !== body.version) throw new GameError(words.changed, 409);
  const limited = await tooMany(access);
  if (limited) return limited;
  const seen = game.changedAt?.toISOString();
  const reason = typeof body.reason === "string" ? body.reason : "";
  switch (body.do) {
    case "look": return Response.json({ look: (await checks.look(press, game)).look });
    case "accept": return Response.json(await checks.decide(press, game, { do: "accept", seen }));
    case "send-back": return Response.json(await checks.decide(press, game, { do: "send-back", parts: fixes(body.parts), seen }));
    case "take-down": return Response.json(await checks.decide(press, game, { do: "take-down", reason, seen }));
    default: throw new GameError(words.action);
  }
};
