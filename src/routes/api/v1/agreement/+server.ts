import { createGames, MAKER_AGREEMENT_VERSION } from "../../../../features/games/games.ts";
import { api, maker } from "../api.server.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  return Response.json({
    version: MAKER_AGREEMENT_VERSION,
    updated: null,
    points: pickMakerWords("en").deal,
    agreed: await createGames().hasAgreed(userId),
  });
});

export const POST = api(async event => {
  const { userId } = await maker(event);
  await createGames().recordAgreement(userId);
  return Response.json({ agreed: true });
});
