import { createGames, MAKER_AGREEMENT_VERSION } from "../../../../features/games/games.ts";
import { api, maker } from "../api.server.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  return Response.json({
    version: MAKER_AGREEMENT_VERSION,
    updated: null,
    // The very lines the Studio shows, each in two parts, so nobody agrees in a terminal to something else.
    points: pickMakerWords("en").studio.points.map((point, i) => {
      const [title] = /^.*?\.(?= |$)/.exec(point)!;
      return { number: i + 1, title, body: point.slice(title.length).trim() };
    }),
    agreed: await createGames().hasAgreed(userId),
  });
});

export const POST = api(async event => {
  const { userId } = await maker(event);
  await createGames().recordAgreement(userId);
  return Response.json({ agreed: true });
});
