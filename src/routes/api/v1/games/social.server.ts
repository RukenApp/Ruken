import { commandId, readSwitch, type Answer, type Player } from "../../../../features/actions/actions.ts";
import { makerTalk, talkRepository } from "../../../../features/talks/talks.ts";
import { problem, readJson } from "../api.server.ts";
import { onGame, type GameCall } from "./game-call.server.ts";

export async function player({ caller, userId }: GameCall): Promise<Player> {
  return { userId, ageBand: await caller.service.ageBandOf(userId) };
}

export const missing = () => problem(404, "We can't find that game or post.");

export function changePost<T>(
  parse: (fields: Record<string, unknown>) => T | null,
  run: (call: GameCall, viewer: Player, id: string, input: T) => Promise<Answer>,
) {
  return onGame(
    async call => {
      const { request } = call.event;
      const fields = await readJson(request);
      const input = fields && parse(fields);
      if (input === null) return problem(400, "Check what you entered and try again.");
      const answer = await run(call, await player(call), request.headers.get("Idempotency-Key")!, input);
      if (answer === 404) return missing();
      if (answer === 403) return problem(403, "You can't do that on this post.");
      if (answer === 409) return problem(409, "That request changed. Try again with a new key.");
      if ("limited" in answer) {
        const response = problem(429, "Please wait and try again.");
        response.headers.set("retry-after", String(answer.limited));
        return response;
      }
      return Response.json(answer.result);
    },
    ({ request }) =>
      commandId.test(request.headers.get("Idempotency-Key") ?? "")
        ? null
        : problem(400, "Send a valid Idempotency-Key."),
  );
}

export function switchTalk(kind: "pin" | "closed") {
  return changePost(readSwitch, ({ game, event }, viewer, id, on) =>
    makerTalk(talkRepository(), viewer, id, game.id, event.params.talk!, kind, on),
  );
}
