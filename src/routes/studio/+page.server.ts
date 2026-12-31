import { captureException } from "@sentry/sveltekit";
import { gate, creatorTile, type CreatorTile } from "../../features/creators/creators.ts";
import { studioInboxCount } from "../../features/gethelp/gethelp.ts";
import { asksFor, makerGameCount, makerPicture } from "../../features/games/games.ts";
import { fansOpen, moneyOn, sharesOpen } from "../../features/money/money.ts";
import { noticesOpen } from "../../features/notices/notices.ts";
import { handOf } from "../../features/studios/studios.ts";
import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
import { pickNoticesWords } from "../../lib/words/notices/index.ts";
import { pickStudiosWords } from "../../lib/words/studios/index.ts";
import { moneyAtHome } from "../make/inbox/money.server.ts";
import type { PageServerLoad } from "./$types";

/** The way to the Creator studio, written here so the page loads none of its words. */
function creatorAtHome({ open, tooYoung, clips, waiting, places }: CreatorTile, grownUp: boolean, languages: string[]) {
  const { tile: w, places: names, post, channel } = pickCreatorsWords(languages),
    [first] = places;
  const has = [clips ? w.count(clips) : "", first ? w.linked(places.length > 1 ? w.both : names[first]) : ""]
    .filter(Boolean)
    .join(" · ");
  const none = open && (tooYoung ? (open === "streams" ? channel.young : post.young) : w.empty[open]);
  return {
    title: w.title,
    line: has || none || "",
    waiting: waiting ? { count: waiting, words: w.waiting } : null,
    post: !has && open !== "streams" && open && !tooYoung ? w.post : null,
    link: !has && open !== "clips" && open && grownUp ? w.link : null,
  };
}

const hasMoney = (root: App.Locals["root"]) => moneyOn(root) || sharesOpen(root) || fansOpen(root);

export const load: PageServerLoad = async event => {
  const pool = gate(event.locals.root, "pool");
  event.setHeaders({ "cache-control": "no-store" });
  const { viewer, root } = event.locals;
  const { languages } = await event.parent();
  // The rest of the Studio stands without it.
  const tile = creatorTile(root, viewer)
    .then(found => found && creatorAtHome(found, !viewer || viewer.ageBand === "adult", languages))
    .catch((cause: unknown) => {
      captureException(
        new Error("The way to the Creator studio didn't load: " + (cause instanceof Error ? cause.name : "unknown")),
      );
      return null;
    });
  if (!viewer) return { count: null, inboxCount: 0, picture: null, money: null, notices: null, creator: await tile };
  // The games and the inbox are the studio's they work in. Money and clips are their own.
  const team = viewer.teams?.find(one => one.working),
    looks = team?.role === "numbers",
    works = team?.id ?? viewer.userId;
  const hand = looks || !team ? undefined : handOf(viewer.userId, team);
  const owns = viewer.teams?.some(one => one.role === "owner");
  // What Ruken emails them about is their own, whichever studio they work in.
  const [creator, count, picture, own, told, money, asks] = await Promise.all([
    tile,
    makerGameCount(works),
    makerPicture(works),
    team && !owns ? makerGameCount(viewer.userId) : 0,
    looks || hand?.edits ? 0 : studioInboxCount(works, undefined, root.hides),
    pool || hasMoney(root) ? moneyAtHome(event.locals, viewer.userId, languages, pool) : null,
    hand ? asksFor(works, hand) : [],
  ]);
  const makes = owns || (team ? own : count) > 0,
    { title, tile: line } = pickNoticesWords(languages);
  return {
    notices: makes && viewer.ageBand === "adult" && noticesOpen(root) ? { title, line } : null,
    count,
    picture,
    inboxCount: told + asks.length + (team ? 0 : (money?.toLookAt ?? 0)),
    name: team?.name ?? viewer.name,
    looks,
    studios: viewer.teams?.length ? pickStudiosWords(languages).tile.switch : null,
    money: money && money.way,
    creator,
  };
};
