// What someone changes on their own page.
import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import type { Finding } from "../../../lib/server/picture-check.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { isAdultOn } from "../../accounts/accounts.ts";
import { actionLimit, fingerprint, receipted } from "../../actions/actions.ts";
import { everLocked, newId } from "../../childsafety/childsafety.ts";
import { type FriendsSee, setFriendsSee } from "../../people/people.ts";
import { endCards, recordAiCall, renewCard, staysHid, wantLabelLook, wantLook } from "../../record/record.ts";
import type { CheckState } from "../checks.ts";
import { type LinkInput, MAX_LINKS, moveLink } from "../links.ts";
import type { Section } from "../sections.ts";
import { LABELS, labelsHid } from "./labels.ts";
import { forgetPictures, newPictures, retire, swapPicture, type Unused } from "./pictures.ts";
import { extras, heldLinks, lockAnyPage, lockPage, openTakedown, orderBy, type PictureKind } from "./rows.ts";

export function editorRepository(userId: string, db = prisma(), clock = systemClock) {
  /** Has a picture or a link that is up wait for a look, when its owner is an adult: those of anyone younger never go to our AI. */
  async function lookIfAdult(
    tx: Prisma.TransactionClient,
    thing: { kind: PictureKind | "link"; thingId: string },
    looker: Pick<Looker, "name"> | undefined,
    at: Date,
  ) {
    const user = looker && (await tx.user.findUnique({ where: { id: userId }, select: { adultOn: true } }));
    if (looker && user && isAdultOn(user.adultOn, clock))
      await wantLook(tx, looker, { ...thing, personId: userId, at });
  }
  return {
    async read() {
      const { user, ...page } = await db.makerPage.findUniqueOrThrow({
        where: { userId },
        include: {
          links: { orderBy: [...orderBy] },
          user: {
            select: {
              _count: { select: { games: { where: { state: "live" } } } },
              games: { take: 1, select: { id: true } },
              studio: { select: { userId: true } },
            },
          },
        },
      });
      const held = await heldLinks(
        db,
        page.links.map(link => link.id),
      );
      return {
        ...page,
        links: page.links.map(link => ({ ...link, check: held.get(link.id) ?? null })),
        maker: user._count.games > 0,
        makes: user.games.length > 0 || !!user.studio,
        ...(await extras(db, page.id)),
        fresh: await newPictures(db, userId),
        hid: await labelsHid(userId, db),
        takenDown: await openTakedown(db, userId),
      };
    },
    /** Puts the page back up, unless Ruken took it down. The lock keeps this from undoing a decision made at the same time. */
    putBack: () =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        if (await openTakedown(tx, userId)) return false;
        await tx.makerPage.update({ where: { userId }, data: { listed: true } });
        return true;
      }),
    /**
     * The row of a picture about to be stored. It comes before its file, so no file is ever without one. Each is later
     * than the last by at least a millisecond, which says which of two sent at once is the newer.
     */
    addPicture: (kind: PictureKind, key: string) =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        const last = await tx.mediaCheck.findFirst({
          where: { ownerId: userId, kind, state: { not: "shown" } },
          orderBy: { at: "desc" },
          select: { at: true },
        });
        const at = new Date(Math.max(clock.epochMs(), last ? last.at.getTime() + 1 : 0));
        return (
          await tx.mediaCheck.create({
            data: { ownerId: userId, kind, key, state: "checking", at },
            select: { id: true },
          })
        ).id;
      }),
    /**
     * Takes a picture that couldn't be stored out of use. The ones before it stay as they were. Answers whether its file
     * must stay: a person got there first, and it is up or was locked.
     */
    dropPicture: (id: string) =>
      db.$transaction(async tx => {
        await lockAnyPage(tx, userId);
        await tx.mediaCheck.updateMany({ where: { id, state: "checking" }, data: { state: "refused" } });
        return (
          (await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } }))?.state === "shown" ||
          (await everLocked(id, tx))
        );
      }),
    clearPicture: (kind: PictureKind) =>
      db.$transaction(async tx => {
        const pageId = await lockPage(tx, userId),
          at = new Date(clock.epochMs());
        return [...(await retire(tx, userId, kind, at)), ...(await swapPicture(tx, userId, pageId, kind, null, at))];
      }),
    forget: (unused: Unused[]) => forgetPictures(unused, db),
    /**
     * Keeps what a check answered, and shows the thing only when it is fine. Answers the pictures it takes the place of.
     * When a newer picture or address, a removal or a person got there first, only the call is kept, and `lost` says a
     * picture's own file is unused too. With a `looker`, what shows waits for a look. What is held waits for a person.
     */
    settle: (id: string, kind: PictureKind | "link", adapter: string, found: Finding, looker?: Pick<Looker, "name">) =>
      db.$transaction(async tx => {
        // The account may have been deleted since, and its page with it.
        const pageId = await lockAnyPage(tx, userId);
        const at = new Date(clock.epochMs());
        const { verdict, sure, saw } = found;
        const aiCallId = await recordAiCall(tx, {
          at,
          port: kind === "link" ? "links" : "pictures",
          adapter,
          purpose: kind,
          subjectKind: kind,
          subjectId: id,
          verdict,
          sure,
          ...(saw && { answer: saw }),
        });
        const fine = verdict === "fine";
        const state: CheckState = fine ? "shown" : "held";
        const { count } = await tx.mediaCheck.updateMany({
          where: { id, state: "checking" },
          data: { state, aiCallId, why: saw || null, decidedAt: fine ? at : null },
        });
        if (kind === "link") {
          const link = count && fine ? await tx.mediaCheck.findUnique({ where: { id }, select: { key: true } }) : null;
          if (link) await lookIfAdult(tx, { kind, thingId: link.key }, looker, at);
          return { lost: false, unused: [] };
        }
        if (!count || !pageId) {
          // Someone decided before the check answered. The call still says that this upload has ended.
          await tx.mediaCheck.updateMany({ where: { id, aiCallId: null }, data: { aiCallId } });
          const now = await tx.mediaCheck.findUnique({ where: { id }, select: { state: true } });
          return { lost: now?.state !== "shown" && !(await everLocked(id, tx)), unused: [] };
        }
        const check = await tx.mediaCheck.findUniqueOrThrow({ where: { id }, select: { key: true, at: true } });
        const older = await retire(tx, userId, kind, at, check.at);
        if (!fine) return { lost: false, unused: older };
        const old = await swapPicture(tx, userId, pageId, kind, check.key, at);
        await lookIfAdult(tx, { kind, thingId: id }, looker, at);
        return { lost: false, unused: [...older, ...old] };
      }),
    sections: (sections: Section[]) => db.$executeRaw`
      INSERT INTO "PageExtra" ("pageId", sections, "changedAt")
      SELECT id, ${sections}::"PageSectionKind"[], NOW() FROM "MakerPage" WHERE "userId" = ${userId}
      ON CONFLICT ("pageId") DO UPDATE SET sections = EXCLUDED.sections, "changedAt" = NOW()`,
    nameNow: async () => (await db.makerPage.findUnique({ where: { userId }, select: { name: true } }))?.name,
    free: async (handle: string) => !(await db.makerPage.count({ where: { handle, userId: { not: userId } } })),
    /** With a `looker`, a new name, line or address waits for a look. The same one again doesn't, and a name or a line that is hidden stays so. */
    async update(
      wanted: { name?: string; handle?: string; themeId?: number; oneLine?: string; listed?: boolean },
      handle?: string,
      looker?: Pick<Looker, "name">,
    ) {
      try {
        return await db.$transaction(async tx => {
          await lockAnyPage(tx, userId);
          const before = await tx.makerPage.findUnique({
            where: { userId },
            select: { name: true, oneLine: true, handle: true },
          });
          const data = { ...wanted };
          if (before && data.name !== undefined && (await staysHid(tx, userId, "name", data.name)))
            data.name = before.name;
          if (before && data.oneLine !== undefined && (await staysHid(tx, userId, "line", data.oneLine)))
            data.oneLine = before.oneLine;
          const result = await tx.makerPage.updateMany({ where: { userId, handle }, data });
          // Taken off by its owner while Ruken has it down, it stays off when that is lifted.
          if (result.count && data.listed === false)
            await tx.pageTakedown.updateMany({ where: { pageUserId: userId, liftedAt: null }, data: { wasUp: false } });
          if (result.count && data.name) await tx.user.update({ where: { id: userId }, data: { name: data.name } });
          for (const [kind, field] of result.count ? LABELS : [])
            if (data[field] !== undefined && data[field] !== before?.[field])
              await wantLabelLook(tx, looker, { kind, personId: userId, at: new Date(clock.epochMs()) });
          return result.count === 1;
        });
      } catch (error) {
        if (wanted.handle && error instanceof Error && "code" in error && error.code === "P2002") return false;
        throw error;
      }
    },
    hide: (id: string, hidden: boolean) =>
      db.pageLink.updateMany({ where: { id, page: { userId } }, data: { hidden } }),
    remove: (id: string) =>
      db.$transaction(async tx => {
        await lockPage(tx, userId);
        const removed = await tx.pageLink.deleteMany({ where: { id, page: { userId } } });
        if (removed.count) {
          await tx.mediaCheck.deleteMany({ where: { kind: "link", key: id } });
          await endCards(tx, { kind: "link", thingId: id }, new Date(clock.epochMs()));
        }
        return removed;
      }),
    /**
     * Adds a link, or changes the one with this id. A new address starts a check of its own, so an answer about the last
     * address can't show this one, and ends what our AI and staff said of the last one. Answers that check, or null when the address
     * is the same and what was decided stands. With a `looker`, a new title of a link that is up waits for a look. One that is held
     * gets another id, so nobody shows a title they never read.
     */
    saveLink: (link: LinkInput, id?: string, looker?: Pick<Looker, "name">) =>
      db.$transaction(async tx => {
        // The lock serializes inserts and reorders, so concurrent tabs cannot add a 31st link.
        const pageId = await lockPage(tx, userId);
        const links = await tx.pageLink.findMany({ where: { pageId }, orderBy: [...orderBy] });
        const before = links.find(row => row.id === id);
        if (id === undefined ? links.length >= MAX_LINKS : !before) return { saved: false, check: null } as const;
        const { id: key } = before
          ? await tx.pageLink.update({ where: { id: before.id }, data: link })
          : await tx.pageLink.create({ data: { pageId, ...link, position: (links.at(-1)?.position ?? -1) + 1 } });
        const about = { kind: "link", thingId: key } as const,
          at = new Date(clock.epochMs());
        if (before?.url === link.url) {
          if (before.title === link.title) return { saved: true, check: null } as const;
          if (!(await heldLinks(tx, [key])).size) await lookIfAdult(tx, about, looker, at);
          await tx.mediaCheck.updateMany({ where: { kind: "link", key, state: "held" }, data: { id: newId() } });
          await renewCard(tx, about, newId(), at);
          return { saved: true, check: null } as const;
        }
        await tx.mediaCheck.deleteMany({ where: { kind: "link", key } });
        if (before) await endCards(tx, about, at);
        const check = await tx.mediaCheck.create({
          data: { ownerId: userId, kind: "link", key, state: "checking", at },
          select: { id: true },
        });
        return { saved: true, check: check.id } as const;
      }),
    move: (id: string, direction: "up" | "down") =>
      db.$transaction(async tx => {
        const pageId = await lockPage(tx, userId);
        const links = await tx.pageLink.findMany({
          where: { pageId },
          orderBy: [...orderBy],
          select: { id: true, position: true },
        });
        const ids = links.map(link => link.id);
        if (!ids.includes(id)) return false;
        for (const [position, moved] of moveLink(ids, id, direction).entries()) {
          if (moved !== ids[position])
            await tx.pageLink.update({ where: { id: moved }, data: { position: links[position]!.position } });
        }
        return true;
      }),
  };
}

export async function saveFriendsSee(
  userId: string,
  id: string,
  change: { key: keyof FriendsSee; on: boolean },
  clock = systemClock,
) {
  const kind = "friends-see";
  const limit = async () => {
    const limiter = createRateLimiter(prisma(), clock);
    const action = await actionLimit(limiter, userId);
    return action.allowed ? limiter.hit("api:people:see:" + userId, { max: 30, windowMs: 60_000 }) : action;
  };
  return receipted(
    { userId, id, kind, limit, fingerprint: await fingerprint(kind, change) },
    (tx, now) => setFriendsSee(tx, userId, change.key, change.on, now),
    clock,
  );
}
