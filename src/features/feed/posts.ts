import type { Clock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import {
  fileAddress,
  gate,
  postForAddress,
  postsForPage,
  postsOfGame,
  postsOfPeople,
  streamsOf,
  type PostCard,
} from "../creators/creators.ts";
import { apartOf } from "../people/people.ts";
import { media, type FeedPosts, type FeedReader, type PostView } from "./ports.ts";

// What creators post, as the feed takes it. `service.ts` knows only the shapes of `ports.ts`, as what the feed loads first may have nothing of `creators`.

/** Of each game on a page: this many streams and this many clips to pick from. */
const FROM_A_GAME = 4;

/** Whose browser gets the files: the session's cookie, or null when nobody is signed in. */
export interface FileReader {
  auth: AppRoot["auth"];
  cookie(): string | null;
}

/** Null while neither clips nor streams are open, and then nothing of theirs is asked or said. */
export function feedPosts(
  root: { auth: { production: boolean; baseURL?: string } },
  reader: FileReader | undefined,
  clock: Clock,
): FeedPosts | null {
  if (!gate(root, "/api/feed/posts", undefined, undefined, clock)) return null;
  const asker = async (viewer: FeedReader) =>
    viewer && { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) };

  /** Null for one that others don't see. Its creator does, on its own page in the Studio. */
  function viewOf({ seen, game, creator, about, marks }: PostCard, viewer: FeedReader): PostView | null {
    if (seen.hidden || (seen.state !== "shown" && seen.state !== "live" && seen.state !== "ended")) return null;
    const post = {
      id: seen.post,
      kind: seen.kind,
      creator: {
        name: creator.name,
        handle: creator.handle,
        photo: creator.photoKey === null ? null : media(creator.photoKey),
        following: creator.following,
        mine: creator.id === viewer?.userId,
      },
    };
    const top = { gameId: game.id, slug: game.slug, marks };
    if ("place" in about) {
      const { place, channel, watching } = about,
        live = seen.state === "live";
      const baseURL = root.auth.baseURL ?? reader?.auth.baseURL;
      let pages;
      if (channel && baseURL) {
        const service = streamsOf({ auth: { production: root.auth.production, baseURL } }, place, clock);
        if (service.name !== "off") {
          const urls = service.pages(channel, new URL(baseURL).hostname);
          const address = (url: URL) => (service.name === "fake" ? url.pathname + url.search : url.href);
          pages = {
            channel: address(urls.channel),
            frame:
              live && place === "twitch" && gate(root, "playerHere", undefined, undefined, clock) && urls.frame
                ? address(urls.frame)
                : null,
          };
        }
      }
      return {
        ...top,
        file: null,
        post: {
          ...post,
          says: about.title,
          stream: {
            place,
            channel,
            live,
            watching,
            endedAt: about.endedAt?.toISOString() ?? null,
            ...(about.endedAt && { endedAgoMs: clock.epochMs() - about.endedAt.getTime() }),
            ...(pages && { pages }),
          },
        },
      };
    }
    if (seen.files !== "signed") return null;
    if (!reader) throw new Error("A clip's file needs somebody to sign it for");
    const cookie = reader.cookie(),
      address = (file: string) => fileAddress({ auth: reader.auth }, seen, file, cookie, clock);
    return {
      ...top,
      post: { ...post, says: about.says, stream: null },
      file: {
        wide: about.wide,
        poster: address("poster.jpg"),
        files: about.sizes.toSorted((a, b) => a - b).map(size => ({ size, url: address(`${String(size)}.mp4`) })),
      },
    };
  }

  return {
    async forPage(viewer, seed, clips) {
      const games = [...new Set(clips.flatMap(({ gameId }) => (gameId === null ? [] : [gameId])))];
      if (!games.length) return [];
      const waiting = await postsOfGame(root, await asker(viewer), games, FROM_A_GAME, clock);
      return postsForPage(seed, clips, waiting).flatMap(({ key, after, post }) => {
        const view = viewOf(post, viewer);
        return view ? [{ key, after, view }] : [];
      });
    },
    async ofPeople(viewer, creatorIds) {
      const cards = await postsOfPeople(
        root,
        { userId: viewer.userId, ageBand: viewer.ageBand, apart: await apartOf(viewer.userId) },
        creatorIds,
        clock,
      );
      return cards.flatMap(card => viewOf(card, viewer) ?? []);
    },
    async one(viewer, postId) {
      const card = await postForAddress(root, await asker(viewer), postId, clock);
      return card && viewOf(card, viewer);
    },
  };
}
