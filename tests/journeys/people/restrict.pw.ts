import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { button, remove, top } from "./person.ts";

test("a restricted reply shows only to its writer", async ({ page, browser, request }, info) => {
  const owner = await player(page, info, "752");
  const other = await browser.newPage();
  const writer = await player(other, info, "753");
  const handle = "fern-" + writer.id.slice(0, 8);
  const db = owner.db;
  const now = new Date();
  await db.makerPage.create({ data: { handle, listed: true, name: "Fern", userId: writer.id } });
  const talk = await db.talk.create({
    data: { userId: owner.id, gameId: "seed-game-orbit", title: "How high?", madeAt: now, changedAt: now },
  });
  try {
    const path = "/api/talks/" + talk.id + "/replies";
    const words = "Jump twice";
    await db.talkReply.create({ data: { talkId: talk.id, userId: writer.id, words, madeAt: now, changedAt: now } });
    expect(await (await page.request.get(path)).text()).toContain(words);
    await db.personLimit.create({ data: { userId: owner.id, otherId: writer.id, kind: "restrict", madeAt: now } });
    await page.goto("/@" + handle);
    await expect(top(page)).toHaveAttribute("data-relation", "none");
    await expect(button(page, "Restrict")).toHaveCount(0);
    for (const client of [other.request, page.request, request]) {
      const result = await client.get(path);
      expect(result.ok()).toBe(true);
      expect((await result.text()).includes(words)).toBe(client === other.request);
    }
  } finally {
    await db.talk.delete({ where: { id: talk.id } });
    await remove(page, "restrict", handle);
    await writer.finish();
    await other.close();
    await owner.finish();
  }
});
