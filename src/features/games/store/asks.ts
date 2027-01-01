// What someone who can edit changed in a studio's game, for the Owner who says yes to it and for the team.
import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { FACE, faceOf, NEWS_WAITS } from "../../accounts/accounts.ts";
import type { AskedOwner, MediaToOk } from "../asked.ts";
import { lookIn } from "../look.ts";
import type { MakerGame } from "../ports.ts";
import type { Part } from "../questions.ts";
import { gameStore } from "./game.ts";
import { changesWords, posterOf } from "./rows.ts";

const askerNamed = { select: { name: true, ...FACE } } as const;
const askerName = (row: { name: string; makerPage: { name: string } | null } | null) =>
  row && (row.makerPage?.name ?? row.name);
type Asker = (Parameters<typeof faceOf>[0] & NonNullable<Parameters<typeof askerName>[0]>) | null;
const askSelect = { at: true, words: true, by: askerNamed, back: askerNamed } as const;
type AskRow = {
  at: Date;
  words: string | null;
  by: Asker;
  back: Asker;
};
const photoIn = (person: Asker) => person && faceOf(person, systemClock);
/** An Owner's note, as whoever reads it sees it. With none, a line in their own language says that notes are off. */
export const noteIn = (words: string) => words || changesWords.sendBack.instead;
const askIn = ({ at, words, by, back }: AskRow) => ({
  by: askerName(by),
  at,
  back: words === null ? null : { by: askerName(back), words: noteIn(words) },
});

/** What an Owner is asked about a game, and who changed which part. Null for a maker's own game, where nobody asks. */
export async function askedOf({ id, hand, makerUserId }: MakerGame): Promise<AskedOwner | null> {
  if (!hand || hand.own) return null;
  const [row, edits, waits] = await Promise.all([
    prisma().ownerAsk.findFirst({ where: { gameId: id, awardId: null, languageId: null }, select: askSelect }),
    prisma().gameEdit.findMany({
      where: { gameId: id, byId: { not: makerUserId } },
      select: { part: true, by: askerNamed },
    }),
    !hand.edits && gameStore(prisma(), hand).othersWork(id),
  ]);
  return {
    edits: hand.edits,
    waits,
    ask: row && askIn(row),
    who: Object.fromEntries(edits.map(({ part, by }) => [part, askerName(by)!])) as Partial<Record<Part, string>>,
  };
}

const mediaAt = (key: string) => "/media/" + key;
/** The clips, pictures and news an Owner looks at: what waits in a live game, and all of them in one that was never out. */
export async function mediaToOk(game: MakerGame): Promise<MediaToOk> {
  const live = game.state === "live",
    gameId = game.id,
    db = prisma(),
    byPlace = [{ position: "asc" as const }];
  const clip = {
    where: { gameId },
    orderBy: [{ shape: "desc" as const }, ...byPlace],
    select: { key: true, shape: true, position: true, encodedAt: true, ladder: true },
  };
  const still = { where: { gameId }, orderBy: byPlace, select: { key: true, position: true, alt: true } };
  const [clips, pictures, posts, outClips, outPictures] = await Promise.all([
    live ? db.gameHeldClip.findMany(clip) : db.gameClip.findMany(clip),
    live ? db.gameHeldPicture.findMany(still) : db.gamePicture.findMany(still),
    db.gameUpdate.findMany({
      where: { gameId, ...(live && NEWS_WAITS) },
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        body: true,
        pictureKey: true,
        heldTitle: true,
        heldBody: true,
        heldPictureKey: true,
        waiting: true,
        tell: { select: { updateId: true } },
      },
    }),
    live ? db.gameClip.findMany(clip) : [],
    live ? db.gamePicture.findMany(still) : [],
  ]);
  const shown = ({ key, encodedAt, ladder }: (typeof clips)[number]) =>
    encodedAt && ladder.length ? posterOf(key, ladder) : { poster: null, video: null };
  return {
    clips: clips.map(clip => {
      const old = outClips.find(({ shape, position }) => shape === clip.shape && position === clip.position);
      return { shape: clip.shape, ...shown(clip), was: old ? shown(old) : null };
    }),
    pictures: pictures.map(({ key, alt, position }) => {
      const old = outPictures.find(one => one.position === position);
      return { src: mediaAt(key), alt, was: old ? { src: mediaAt(old.key), alt: old.alt } : null };
    }),
    posts: posts.map(post => {
      const changed = live && !post.waiting,
        key = changed ? post.heldPictureKey : post.pictureKey;
      return {
        id: post.id,
        title: post.heldTitle ?? post.title,
        body: post.heldBody ?? post.body,
        picture: key && mediaAt(key),
        was: changed
          ? { title: post.title, body: post.body, picture: post.pictureKey && mediaAt(post.pictureKey) }
          : null,
        // News that is out was told already.
        tells: !changed && !!post.tell,
      };
    }),
    banner:
      live && game.heldBannerKey
        ? { now: game.bannerKey ? mediaAt(game.bannerKey) : null, next: mediaAt(game.heldBannerKey) }
        : null,
    look:
      live && game.heldAnswers?.page_look ? { now: lookIn(game.look), next: lookIn(game.heldAnswers.page_look) } : null,
  };
}

/** Everything a studio's team asked an Owner about, or had sent back, the newest first. An achievement and a language are each asked about by themselves. */
export async function asksIn(studioId: string) {
  const rows = await prisma().ownerAsk.findMany({
    where: { game: { makerUserId: studioId, state: { in: ["draft", "sent_back", "live", "waiting", "taken_off"] } } },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: {
      id: true,
      ...askSelect,
      byId: true,
      backAt: true,
      game: { select: { slug: true, name: true, state: true } },
      award: { select: { id: true, code: true, title: true, achievementId: true } },
      language: { select: { code: true } },
    },
  });
  return rows.map(({ id, byId, backAt, game, award, language, ...row }) => ({
    id,
    byId,
    backAt,
    game,
    ...askIn(row),
    /** The photo of whoever its row names: who asked, or the Owner who sent it back. */
    photo: photoIn(row.words === null ? row.by : row.back),
    // The change to one that is out has that one's address.
    award: award && { id: award.achievementId ?? award.id, code: award.code, name: award.title },
    language: language && language.code,
  }));
}
export type AskIn = Awaited<ReturnType<typeof asksIn>>[number];

/** What waits for this person: an Owner has each ask that nobody answered, and someone who can edit has theirs that came back. */
export const asksFor = async (studioId: string, { personId, edits }: { personId: string; edits: boolean }) =>
  (await asksIn(studioId)).filter(one => (edits ? one.back && one.byId === personId : !one.back));
