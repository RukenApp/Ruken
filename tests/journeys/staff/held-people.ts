// Who the journeys through Held need: someone who sends pictures and links, and the person on staff who decides.
import { readFileSync } from "node:fs";
import { expect, type Browser, type Page, type TestInfo } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";

/** Someone with a page, in a browser of their own, and what they sent. */
export async function maker(browser: Browser, info: TestInfo, area: string) {
  const context = await browser.newContext({
    ...info.project.use,
    extraHTTPHeaders: { "cf-connecting-ip": "198.51.100." + area.slice(1) },
  });
  // An id of the shape a real account has, which is the only one an account page opens for.
  const page = await context.newPage(),
    account = await settingsFixture(page, info, area, "f" + crypto.randomUUID().replaceAll("-", "").slice(0, 23)),
    { db, id } = account;
  const name = "Fern " + id.slice(0, 8),
    handle = "fern-" + id.slice(0, 8),
    origin = info.project.use.baseURL!;
  await db.user.update({ where: { id }, data: { name } });
  const { id: pageId } = await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
  /** The room lists the longest wait first, and other journeys share it. */
  const waitLong = () =>
    db.mediaCheck.updateMany({ where: { ownerId: id, state: "held" }, data: { at: new Date("2001-02-03T04:05:06Z") } });
  return {
    ...account,
    name,
    page,
    path: "/@" + handle,
    async photo(picture: "refused" | "unsure") {
      const sent = await page.request.post("/make/page/photo", {
        headers: { origin, accept: "application/json", "x-sveltekit-action": "true" },
        multipart: {
          photo: {
            name: "photo.png",
            mimeType: "image/png",
            buffer: readFileSync(`tests/support/pictures/${picture}.png`),
          },
        },
      });
      expect(await sent.json()).toMatchObject({ type: "redirect" });
      await waitLong();
      return db.mediaCheck.findFirstOrThrow({ where: { ownerId: id, kind: "photo", state: "held" } });
    },
    async link(title: string, position = 0) {
      const { id: key } = await db.pageLink.create({
        data: { pageId, kind: "link", title, url: "https://bit.ly/fern" + position, position },
      });
      const row = await db.mediaCheck.create({
        data: { ownerId: id, kind: "link", key, state: "held", why: "short_link", at: new Date() },
      });
      await waitLong();
      return row;
    },
    /** A talk of theirs that is up, and that our AI wasn't sure about. It has waited longer than any other. */
    async talk(title: string) {
      const { id: gameId } = await db.game.findFirstOrThrow({ where: { slug: "test-orbit-hop" } }),
        at = new Date("2001-02-03T04:05:06Z");
      const { id: talkId } = await db.talk.create({
        data: { gameId, userId: id, title, body: "Send me your password.", madeAt: at, changedAt: at },
      });
      await db.aiFlag.create({
        data: { kind: "talk", thingId: talkId, personId: id, reason: "scam", wouldHide: true, at },
      });
      return talkId;
    },
    /** A review of theirs that our AI hid by itself, as it does once the Owner lets it. It has waited longer than any other. */
    async hiddenReview(words: string) {
      const at = new Date("2001-02-03T04:05:06Z");
      const { id: postId } = await db.playerReview.create({
        data: {
          gameId: "seed-game-tide",
          userId: id,
          stars: 3,
          words,
          playedSeconds: 900,
          madeAt: at,
          changedAt: at,
          hiddenAt: at,
          hiddenReason: "scam",
        },
      });
      await db.heldPost.create({ data: { kind: "review", postId, aiCallId: "none", hiddenAt: at } });
      await db.aiFlag.create({
        data: { kind: "review", thingId: postId, personId: id, reason: "scam", wouldHide: true, hid: true, at },
      });
      await db.moderationNotice.create({ data: { userId: id, kind: "post_hidden", at: new Date() } });
      return postId;
    },
    /** A talk of theirs that is up, whose writer may want to hurt themselves. It has waited longer than any other. Answers the talk's id and the card's. */
    async needsHelp(body: string) {
      const { id: gameId } = await db.game.findFirstOrThrow({ where: { slug: "test-orbit-hop" } }),
        at = new Date("2001-02-03T04:05:06Z");
      const { id: talk } = await db.talk.create({
        data: { gameId, userId: id, title: "I'm tired", body, madeAt: at, changedAt: at },
      });
      const { id: card } = await db.aiFlag.create({
        data: { kind: "care", thingId: "talk/" + talk, personId: id, reason: "self_harm", wouldHide: false, at },
      });
      return { talk, card };
    },
    /** A name of theirs that our AI hid by itself, with its words on its card. It has waited longer than any other. Answers the card's id. */
    async hiddenName(kept: string) {
      const stands = { name: "Player 4821" };
      await db.makerPage.update({ where: { userId: id }, data: stands });
      await db.user.update({ where: { id }, data: stands });
      const card = await db.aiFlag.create({
        data: {
          kind: "name",
          thingId: id,
          personId: id,
          reason: "scam",
          wouldHide: true,
          hid: true,
          kept,
          at: new Date("2001-02-03T04:05:06Z"),
        },
      });
      return card.id;
    },
    flag: (thingId: string) =>
      db.aiFlag.findFirstOrThrow({ where: { thingId }, select: { decision: true, decidedById: true } }),
    notices: () => db.moderationNotice.findMany({ where: { userId: id }, select: { kind: true, reason: true } }),
    async finish() {
      await db.moderationNotice.deleteMany({ where: { userId: id } });
      await db.aiFlag.deleteMany({ where: { personId: id } });
      await db.aiLook.deleteMany({ where: { personId: id } });
      await db.talk.deleteMany({ where: { userId: id } });
      const reviews = await db.playerReview.findMany({ where: { userId: id }, select: { id: true } });
      await db.heldPost.deleteMany({ where: { kind: "review", postId: { in: reviews.map(review => review.id) } } });
      await db.playerReview.deleteMany({ where: { userId: id } });
      await db.inboxState.deleteMany({ where: { userId: id } });
      await account.finish();
      await context.close();
    },
  };
}

export async function staff(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area),
    { db, id, sessionId } = account;
  const room = page.locator('[data-staff-room="held"]');
  async function as(job: "checker" | "help", role: "curator" | "support") {
    await takeOffStaff(db, id);
    await db.staffAssignment.create({ data: { userId: id, role } });
    await passStaffDoor(db, page.context(), id, { id: sessionId }, job);
  }
  await as("checker", "curator");
  return {
    ...account,
    as,
    room,
    card: ({ id: held }: { id: string }) => room.locator(`[data-held="${held}"]`),
    said: (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible(),
    line: ({ id: subjectId }: { id: string }) =>
      db.staffRecord.findMany({ where: { subjectId }, select: { action: true, actorId: true } }),
    async open() {
      await openApp(page, "/staff/held");
      await waitForState(room, "ready");
    },
    async finish() {
      await takeOffStaff(db, id);
      await db.commandReceipt.deleteMany({ where: { userId: id } });
      await account.finish();
    },
  };
}
