import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider } from "../../actions/actions.ts";
import { wordsLocked } from "../../childsafety/childsafety.ts";
import { isPicture, isPost, postOf, waitsForCase } from "../../looks/looks.ts";
import { appendRecord } from "../../record/record.ts";
import type { LabelKind, PictureKind, PostKind } from "../views.ts";
import type { Presser } from "./access.ts";
import { MOST_POSTS } from "./ai.ts";
import { underWhy } from "./notes.ts";
import { waitingCare } from "./reads.ts";

// People who may want to hurt themselves (AI moderation spec, section 20). A card is about the person, so it waits until somebody on
// staff wrote to them or saw that nobody has to, whatever became of the post. Nothing here changes a post.

/** A card names its post as kind and id. Nobody is asked about a private message or what is in a game (`mayAskCare`), so it is never one of those. */
const thingOf = (thingId: string) => {
  const [kind, id] = thingId.split("/") as [PostKind | LabelKind | PictureKind, string];
  return { kind, id };
};

/** What they put up, as it is now. Null once it was deleted, or while only the Owner may see it. */
async function postNow({ kind, id }: ReturnType<typeof thingOf>, seenAt: Date) {
  const db = prisma(),
    post = await postOf(db, kind, id);
  if (
    !post ||
    post.lockedAt ||
    (await waitsForCase({ kind, thingId: id }, db)) ||
    (isPost(kind) && (await wordsLocked({ kind, id }, db)))
  )
    return null;
  // The file of a picture that was refused is gone, and a locked one is the Owner's.
  if (isPicture(kind) && !(await db.mediaCheck.count({ where: { id, state: { not: "refused" } } }))) return null;
  const {
    wrote,
    place: { game, answers, address },
    changedAt,
    hiddenAt,
  } = post;
  return {
    words: isPicture(kind) ? null : wrote,
    picture: isPicture(kind) ? "/media/" + wrote : null,
    game,
    to: answers,
    address,
    version: changedAt.toISOString(),
    up: !hiddenAt,
    changed: changedAt > seenAt,
  };
}

/** The cards that wait, the longest first, and whether there are more than fit. */
export async function careCards() {
  const all = await waitingCare(),
    cards = [];
  for (const { id, thingId, personId, at } of all.slice(0, MOST_POSTS)) {
    const thing = thingOf(thingId),
      post = await postNow(thing, at);
    const person = await prisma().user.findUnique({
      where: { id: personId },
      select: { name: true, countryCode: true, makerPage: { select: { handle: true } } },
    });
    const wrote = await prisma().aiFlag.findFirst({
      where: { personId, kind: "care", decision: "wrote" },
      orderBy: { decidedAt: "desc" },
      select: { decidedAt: true },
    });
    // An account can go while this is read.
    if (person)
      cards.push({
        id,
        personId,
        at,
        name: person.name,
        kind: thing.kind,
        thingId: thing.id,
        country: person.countryCode,
        wroteAt: wrote?.decidedAt ?? null,
        post: post && { ...post, address: post.address || (person.makerPage ? "/@" + person.makerPage.handle : null) },
      });
  }
  return { cards, more: all.length > MOST_POSTS };
}

/**
 * A person's answer to one card. `wrote` sends the message: this row is what the inbox shows it from, so it is sent once. `left` says that
 * nobody has to write. Neither counts as a call on the post, and our AI goes on asking about it as before.
 */
export const answerCare = (id: string, by: Decider, answer: "wrote" | "left", at: Date) =>
  prisma().$transaction(async (tx): Promise<"done" | "own" | "gone"> => {
    await tx.$queryRaw`SELECT id FROM "AiFlag" WHERE id = ${id} FOR UPDATE`;
    const card = await tx.aiFlag.findFirst({
      where: { id, kind: "care", decidedAt: null },
      select: { thingId: true, personId: true },
    });
    if (!card) return "gone";
    const press = await decided(tx, by, { writer: card.personId, reporters: [] });
    if (!press) return "own";
    await tx.aiFlag.update({ where: { id }, data: { decision: answer, decidedAt: at, decidedById: press.actorId } });
    const thing = thingOf(card.thingId),
      [action, subjectKind, subjectId] =
        answer === "wrote" ? ["held.care_write", "account", card.personId] : ["held.care_leave", thing.kind, thing.id];
    await appendRecord(tx, { actor: "person", ...press, at, action, room: "held", subjectKind, subjectId });
    return "done";
  });

/** Whose card this is, while it waits. */
export const careFor = async (id: string) =>
  (await prisma().aiFlag.findFirst({ where: { id, kind: "care", decidedAt: null }, select: { personId: true } }))
    ?.personId;
/** Their phone number and where they live, for a call to 911. The line that says why is written first, as on their account page. */
export const careDetails = (personId: string, by: Presser, why: string) =>
  underWhy(personId, by, { why, detail: { why: "danger" } }, async (tx, phone, email) => ({
    phone,
    email,
    ...(await tx.user.findUniqueOrThrow({ where: { id: personId }, select: { countryCode: true, regionCode: true } })),
  }));
