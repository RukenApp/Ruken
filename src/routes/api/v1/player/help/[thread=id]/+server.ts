import { threadForAsker } from "../../../../../../features/gethelp/gethelp.ts";
import { reads } from "../../player.server.ts";

/** A question this person asked a maker, with the answers. */
export const GET = reads(async ({ params, locals: { viewer } }) => {
  const thread = await threadForAsker(viewer, params.thread!);
  return (
    thread && {
      game: { slug: thread.game.slug, name: thread.game.name },
      maker: thread.maker,
      state: thread.state,
      messages: thread.messages.map(({ id, fromMaker, words, madeAt }) => ({ id, fromMaker, words, madeAt })),
    }
  );
});
