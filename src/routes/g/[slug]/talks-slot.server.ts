import type { Access } from "../../../features/talks/talks.browser.ts";
import { systemClock } from "../../../lib/clock.ts";
import { pageActions } from "../../../features/actions/actions.ts";
import { playedSecondsOf } from "../../../features/play/play.ts";
import { mayPost, talkRepository, talksOf } from "../../../features/talks/talks.ts";

export async function access(slug: string, { viewer }: App.Locals): Promise<Access> {
  if (!viewer) return "signed-out";
  if ((await pageActions(slug, viewer.userId))?.own) return "rest";
  const game = await talkRepository().game(viewer, slug);
  return game && mayPost(false, (await playedSecondsOf(viewer.userId, game.id)).seconds) ? "rest" : "cant-yet";
}

export async function talksSlot(slug: string, locals: App.Locals) {
  const list = await talksOf(locals.viewer, slug, "busy");
  return list && { ...list, talks: list.talks.slice(0, 3), now: systemClock.epochMs(), slug };
}
