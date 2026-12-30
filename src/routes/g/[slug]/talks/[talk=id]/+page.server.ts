import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { thread, repliesOf } from "../../../../../features/talks/talks.ts";
import { systemClock } from "../../../../../lib/clock.ts";
import { access } from "../../talks-slot.server.ts";

export const load: PageServerLoad = async ({ locals, params, parent }) => {
  const { game } = await parent();
  if (game.state !== "ready") error(404);
  const talk = await thread(locals.viewer, params.talk);
  if (!talk || talk.game.slug !== params.slug) error(404);
  const replies = !talk.hidden ? await repliesOf(locals.viewer, talk.id) : null;
  return {
    name: game.name,
    maker: game.maker,
    talk,
    replies: replies ?? { replies: [], next: null },
    access: await access(params.slug, locals),
    now: systemClock.epochMs(),
  };
};
