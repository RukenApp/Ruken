import { makingSignals, reportsOpen } from "../../../../../../features/kit/kit.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ event, game }) =>
  Response.json({ signals: await makingSignals(game, reportsOpen(event.locals.root)).list() }),
);

export const POST = onGame(async ({ event, game }) =>
  Response.json(await makingSignals(game, reportsOpen(event.locals.root)).add((await readJson(event.request)) ?? {}), {
    status: 201,
  }),
);
