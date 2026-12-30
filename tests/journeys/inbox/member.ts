import { expect, type Page, type TestInfo } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";

export const gameId = "seed-game-orbit";
export const actor = "seed-member-two";
export const beforeRelease = new Date("2026-11-30");

export async function member(page: Page, info: TestInfo, area: string) {
  const account = await player(page, info, area);
  const { db, id: userId } = account;
  const screen = page.locator("[data-inbox]");
  const madeAt = new Date(Date.now() - 60_000);
  const posted = { madeAt, changedAt: madeAt };
  return {
    db,
    userId,
    screen,
    posted,
    async talk(count = 1) {
      const { id: talkId } = await db.talk.create({ data: { userId, gameId, title: "The last jump", ...posted } });
      await db.talkReply.createMany({
        data: Array.from({ length: count }, (_, i) => {
          const at = new Date(+madeAt - i);
          return { talkId, userId: actor, words: "Answer " + i, madeAt: at, changedAt: at };
        }),
      });
      return talkId;
    },
    async open(state = "ready") {
      const mark = page.waitForResponse(response => response.url().endsWith("/api/inbox/seen"));
      await openApp(page, "/inbox");
      await waitForState(screen, state);
      expect((await mark).status()).toBe(204);
    },
    async finish() {
      await db.talk.deleteMany({ where: { userId } });
      await db.playerReview.deleteMany({ where: { userId } });
      await db.makerFollow.deleteMany({ where: { makerId: userId } });
      await db.gameFollow.deleteMany({ where: { userId } });
      await db.playtester.deleteMany({ where: { userId } });
      await db.inboxState.deleteMany({ where: { userId } });
      await account.finish();
    },
  };
}
