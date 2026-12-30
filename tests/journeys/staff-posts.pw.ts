import { expect, test, type APIResponse } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { accountFixture, secret } from "../support/accounts.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { cardGivesFocusBack, passStaffDoor } from "../support/staff.ts";
import { waitForState } from "../support/wait.ts";

test("a reported review and reply show in the staff reports with no reporter named and Take it down hides them", async ({
  page,
}, info) => {
  const { db } = accountFixture(page, info, "629");
  const token = crypto.randomUUID(),
    tag = token.slice(0, 8);
  const origin = "http://localhost:4173";
  const list = "/staff/reports";
  const api = "/api/staff/posts/";
  const state = (phase: string) => waitForState(page.locator(".staff"), phase);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const check = (response: APIResponse, status: number) => {
    expect(response.status(), response.url()).toBe(status);
    expect(response.headers()["cache-control"]).toContain("no-store");
  };
  const read = async (path: string) => {
    const response = await page.request.get(path);
    check(response, 200);
    return response.text();
  };
  const handle = "private-" + tag;
  const reporter = await db.user.create({
    data: {
      name: "Reporter " + tag,
      email: handle + "@test.ruken.invalid",
      makerPage: { create: { handle, name: handle } },
    },
  });
  const anonymous = async (html: string) => {
    for (const value of [reporter.id, reporter.name, handle]) expect(html).not.toContain(value);
  };
  const writer = await db.user.create({
    data: { name: "Writer " + tag, email: "writer-" + tag + "@test.ruken.invalid" },
  });
  const member = await db.user.create({
    data: {
      name: "Member " + tag,
      email: tag + "@test.ruken.invalid",
      adultOn: new Date("1990-01-01"),
      sessions: { create: { token, expiresAt: new Date("2099-01-01") } },
    },
  });
  const madeAt = new Date(),
    dates = { madeAt, changedAt: madeAt };
  const post = { ...dates, userId: writer.id, gameId: "seed-game-orbit" };
  const report = { ...dates, userId: reporter.id, reason: "hateful" as const, note: "Please check " + tag };
  const review = await db.playerReview.create({
    data: { ...post, stars: 2, playedSeconds: 900, words: "Level " + tag },
  });
  const talk = await db.talk.create({ data: { ...post, title: "Tips " + tag, replyCount: 2, lastReplyAt: madeAt } });
  const reply = await db.talkReply.create({
    data: { ...dates, userId: writer.id, talkId: talk.id, words: "Jump " + tag },
  });
  const child = await db.talkReply.create({
    data: { ...dates, userId: writer.id, talkId: talk.id, parentId: reply.id, words: "Child " + tag },
  });
  try {
    await db.reviewReport.create({ data: { ...report, reviewId: review.id } });
    await db.talkReport.createMany({
      data: [
        { ...report, talkId: talk.id },
        { ...report, replyId: reply.id },
        { ...report, replyId: child.id },
      ],
    });
    const key = { origin, "Idempotency-Key": crypto.randomUUID() };
    const path = "review/" + review.id;
    const address = list + "/post/" + path;
    const data = { action: "leave-up", version: madeAt.toISOString(), reason: null };
    const denied = async () => {
      check(await page.request.get(address), 404);
      check(await page.request.post(api + path, { data }), 404);
      check(await page.request.post(api + path, { data, headers: key }), 404);
    };
    await denied();
    const signature = await makeSignature(token, secret);
    await page
      .context()
      .addCookies([
        { name: "rk_session", value: encodeURIComponent(token + "." + signature), url: origin, httpOnly: true },
      ]);
    await denied();
    await db.staffAssignment.create({ data: { role: "moderator", userId: member.id } });
    await passStaffDoor(db, page.context(), member.id, { token });
    check(await page.request.post(api + path, { data }), 403);
    check(await page.request.post(api + path, { data: "bad", headers: key }), 415);
    check(await page.request.post(api + path, { data: { ...data, version: "x".repeat(8192) }, headers: key }), 413);
    check(await page.request.post(api + path, { data, headers: { origin } }), 400);
    const reviews = "/api/games/test-orbit-hop/reviews?sort=newest";
    const thread = "/api/talks/" + talk.id;
    expect(await read(reviews)).toContain(review.words);
    expect(await read(thread + "/replies")).toContain(reply.words);
    await plugInPad(page);
    await openApp(page, list);
    await state("ready");
    await anonymous(await read(list));
    await anonymous(await page.content());
    const open = async (words: string) => {
      await page.getByRole("button", { name: new RegExp(words) }).click();
      await expect(page.getByText(report.note)).toBeVisible();
      await waitForState(pageRoot(page), "ready");
      await state("ready");
      await anonymous(await page.content());
    };
    await open(talk.title);
    await cardGivesFocusBack(page, "Take it down");
    await button("Leave it up").press("Enter");
    await state("decided");
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    expect(await read(thread)).toContain(talk.title);
    await openApp(page, list);
    await expect(page.getByText(talk.title)).toHaveCount(0);
    await open(review.words!);
    await anonymous(await read(address));
    await db.playerReview.update({ where: { id: review.id }, data: { changedAt: new Date(madeAt.getTime() + 1) } });
    const conflict = page.waitForResponse(origin + api + path);
    await button("Leave it up").click();
    expect((await conflict).status()).toBe(409);
    await state("conflict");
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    await openApp(page, address);
    await page.route("**/api/staff/posts/**", route => route.abort(), { times: 1 });
    await button("Leave it up").click();
    await state("failed");
    const held = Promise.withResolvers<void>();
    await page.route(
      "**/api/staff/posts/**",
      async route => {
        await held.promise;
        await route.abort();
      },
      { times: 1 },
    );
    await button("Leave it up").click();
    await state("deciding");
    try {
      await openApp(page, list);
    } finally {
      held.resolve();
    }
    for (const words of [review.words!, reply.words]) {
      await open(words);
      await button("Take it down").focus();
      await pressPad(page, PAD.a);
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("radio", { name: "It's mean or hateful" }).click();
      await dialog.getByRole("button", { name: "Take it down" }).click();
      await state("decided");
      await openApp(page, list);
      await expect(page.getByText(words)).toHaveCount(0);
    }
    await expect(page.getByText(child.words)).toHaveCount(0);
    expect(await read(reviews)).not.toContain(review.words);
    expect(JSON.parse(await read(thread))).toMatchObject({ replyCount: 0, lastReplyAt: null });
    expect(JSON.parse(await read(thread + "/replies")).replies).toEqual([]);
  } finally {
    await db.session.deleteMany({ where: { token } });
    await db.talk.delete({ where: { id: talk.id } });
    await db.playerReview.delete({ where: { id: review.id } });
    await db.$disconnect();
  }
});
