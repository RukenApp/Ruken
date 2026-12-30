// The links and labels on a page, and what Ruken looks at again.
import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { hiddenLabels, looksOn, wantLook } from "../../record/record.ts";
import type { HidWords, RefusalReason } from "../ports.ts";
import { heldLinks, lockAnyPage } from "./rows.ts";

/**
 * Gives a link a new check, with its page held: hidden until a person says, refused or shown. The old one goes, and its id with it, so
 * nobody decides on the link from a list they opened before.
 */
export async function recheckLink(
  tx: Prisma.TransactionClient,
  { id: key, ownerId }: { id: string; ownerId: string },
  {
    state,
    at,
    ...rest
  }: {
    state: "held" | "refused" | "shown";
    at: Date;
    why?: RefusalReason;
    aiCallId?: string | null;
    decidedById?: string;
  },
): Promise<void> {
  await tx.mediaCheck.deleteMany({ where: { kind: "link", key } });
  await tx.mediaCheck.create({
    data: { ownerId, kind: "link", key, state, at, decidedAt: state === "held" ? null : at, ...rest },
  });
}

/** Puts these words where a person's name or their line is, with their page held. */
export async function setLabel(
  tx: Prisma.TransactionClient,
  userId: string,
  kind: "name" | "line",
  words: string,
): Promise<void> {
  await tx.makerPage.update({ where: { userId }, data: kind === "name" ? { name: words } : { oneLine: words } });
  if (kind === "name") await tx.user.update({ where: { id: userId }, data: { name: words } });
}
/** Takes a name or a line off everywhere. A line is empty then, and a name is `Player` and four digits, as everyone has one. */
export const clearLabel = (tx: Prisma.TransactionClient, userId: string, kind: "name" | "line") =>
  setLabel(
    tx,
    userId,
    kind,
    kind === "line"
      ? ""
      : pickProfileWords("en").standIn(1000 + (crypto.getRandomValues(new Uint32Array(1))[0]! % 9000)),
  );
/** Whether a person's name and their line are hidden, as they read it. A case of the Owner's changes nothing: one that waited still does, and one that staff took down stays down. */
export async function labelsHid(
  userId: string,
  db: Prisma.TransactionClient,
): Promise<{ name: HidWords; line: HidWords }> {
  const hidden = await hiddenLabels(userId, db);
  const of = (kind: string) => {
    const mine = hidden.filter(label => label.kind === kind);
    return !mine.length ? null : mine.some(({ decidedById }) => decidedById) ? "down" : "waits";
  };
  return { name: of("name"), line: of("line") };
}
export const LABELS = [
  ["name", "name"],
  ["line", "oneLine"],
  ["handle", "handle"],
] as const;

/** How far back `lookAtGrown` goes, so a job that didn't run for days misses nobody. */
const GROWN_MS = 7 * 86_400_000;
/**
 * Has what people put up before they turned 18 wait for a look, once they have: their photo, their banner and their links, which nobody else
 * saw and which never went to our AI. What was looked at already isn't asked about again. Nor is a picture from before there were checks.
 */
export async function lookAtGrown(looker: Pick<Looker, "name">, clock: Clock, db = prisma()): Promise<void> {
  if (looker.name === "off" || !(await looksOn(looker, db)).looks) return;
  const at = new Date(clock.epochMs());
  const people = await db.user.findMany({
    select: { id: true, adultOn: true },
    where: {
      status: "active",
      adultOn: { gte: new Date(at.getTime() - GROWN_MS), lte: at },
      makerPage: { isNot: null },
    },
  });
  for (const { id: personId } of people.filter(({ adultOn }) => isAdultOn(adultOn, clock)))
    await db.$transaction(async tx => {
      const pageId = await lockAnyPage(tx, personId);
      if (!pageId) return;
      const links = (await tx.pageLink.findMany({ where: { pageId }, select: { id: true } })).map(({ id }) => id),
        held = await heldLinks(tx, links);
      const pictures = await tx.mediaCheck.findMany({
        where: { ownerId: personId, kind: { in: ["photo", "banner"] }, state: "shown" },
        select: { id: true, kind: true },
      });
      const things = [
        ...pictures.map(({ id, kind }) => ({ kind: kind as string, thingId: id })),
        ...links.filter(id => !held.has(id)).map(thingId => ({ kind: "link", thingId })),
      ];
      const known = await tx.aiLook.findMany({
        where: { personId, thingId: { in: things.map(({ thingId }) => thingId) } },
        select: { thingId: true },
      });
      for (const thing of things)
        if (!known.some(({ thingId }) => thingId === thing.thingId))
          await wantLook(tx, looker, { ...thing, personId, at });
    });
}
