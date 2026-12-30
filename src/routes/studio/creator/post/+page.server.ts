import { error } from "@sveltejs/kit";
import {
  canBeLookedAt,
  CLIP_BYTES,
  CLIP_LEAST_MS,
  CLIP_MOST_MS,
  gamesToPost,
  gate,
  LIMITS,
  mayPost,
  ownClipPage,
  SAYS_MOST,
  uploadsStopped,
} from "../../../../features/creators/creators.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { fileReader } from "../../../feed/viewer.server.ts";
import { maker } from "../../../make/studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  if (!gate(event.locals.root, "/studio/creator/post")) error(404);
  const viewer = maker(event, "private, no-store"),
    { locals, url, cookies } = event,
    { root } = locals;
  const post = url.searchParams.get("post"),
    game = url.searchParams.get("game");
  const blocked = await mayPost(viewer, gate(root, "young"));
  if (blocked) return { menu: false, blocked };
  if (!(await canBeLookedAt(root, new Date(systemClock.epochMs()))))
    return { menu: false, blocked: (await uploadsStopped()) ? ("closed" as const) : ("rest" as const) };
  const clip = post && (await ownClipPage(root, viewer, post, fileReader(locals, cookies).cookie()));
  if (post !== null && (!clip || !["draft", "sent-back", "failed"].includes(clip.state))) error(404);
  const slug = clip ? clip.game.slug : game;
  if (slug !== null && (!slug || slug.length > 100)) error(404);
  const games = await gamesToPost(viewer, "", slug ?? undefined);
  if (slug && !games.length) return { menu: false, blocked: "game" as const };
  return {
    menu: false,
    blocked: null,
    start: {
      games: slug ? [] : games,
      picked: slug ? games[0]! : null,
      post,
      says: clip ? (clip.says ?? "") : "",
      replace: !!clip && clip.state !== "draft",
      uploaded: !!clip && !!clip.uploaded,
      name: viewer.name,
      young: viewer.ageBand !== "adult",
      preview: !root.auth.production,
      bounds: { ...LIMITS, bytes: CLIP_BYTES, least: CLIP_LEAST_MS, most: CLIP_MOST_MS, letters: SAYS_MOST },
    },
  };
};
