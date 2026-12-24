import type { Looker } from "../../lib/server/looker.ts";
import { command, type Answer, type Result } from "../actions/actions.ts";
import { looksOn } from "../record/record.ts";
import { makerGame, forGame, threadForMaker, answer, report } from "./repository.ts";
import { readReport, readWords } from "./rules.ts";
export { studioQuery, readCursor, studioCursor } from "./rules.ts";
export { forGame, threadForMaker, answer, report };
export { forMaker, studioInboxCount, ask, openThreadId, threadForAsker, write, setState } from "./repository.ts";
export { readWords, offered } from "./rules.ts";

/** Whether our AI checks each message now, so the chat says that it does. */
export const checksMessages = async (looker: Pick<Looker, "name">) => looker.name !== "off" && (await looksOn(looker)).messages;

export const noStore = { "cache-control": "private, no-store" };
export const empty = (status: number) => new Response(null, { status, headers: noStore });

// Keep the shared streaming parser and error responses. Only project successful receipts onto the wire.
export async function helpCommand<T>(request: Request, parse: (fields: Record<string, unknown>) => T | null,
  run: (id: string, input: T) => Promise<Answer | 400>) {
  let success: Response | undefined;
  const response = await command(request, parse, async (id, input) => {
    const answer = await run(id, input);
    if (answer === 400) { success = empty(400); return { result: {} }; }
    if (typeof answer === "number" || "limited" in answer) return answer;
    success = project(answer.result);
    return { result: {} };
  });
  if (success) return success;
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
}

function project(result: Result) {
  if ("reported" in result || "hidden" in result) return Response.json(result, { headers: noStore });
  if ("threadId" in result)
    return Response.json({ thread: result.threadId }, { status: result.existing ? 409 : 201, headers: noStore });
  if ("messageId" in result) return Response.json({ message: result.messageId }, { status: 201, headers: noStore });
  return Response.json({ fixed: result.fixed }, { headers: noStore });
}

export async function makerHelp(userId: string, slug: string, thread?: string, request?: Request, message?: string, looker?: Pick<Looker, "name">) {
  const game = await makerGame(userId, slug);
  if (!game) return empty(404);
  const gameId = game.id;
  if (!thread) {
    const threads = await forGame(userId, gameId);
    return threads ? Response.json({ threads }, { headers: noStore }) : empty(404);
  }
  if (request && message) return helpCommand(request, readReport,
    (id, { reason, note }) => report({ userId, gameId, threadId: thread }, id, message, reason, note));
  if (request) return helpCommand(request, fields => Object.keys(fields).length === 1 ? readWords(fields.words) : null,
    (id, words) => answer(userId, id, thread, words, { gameId, looker }));
  const row = await threadForMaker(userId, thread, { gameId });
  return row ? Response.json(row, { headers: noStore }) : empty(404);
}

export { reported, caseForStaff, decide, decideHiddenMessage, hideMessage, holdMessage, undoHiddenMessage, whoseAnswer, whoseMessage } from "./repository.ts";
export { readReport, readDecision } from "./rules.ts";
