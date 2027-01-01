import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, passStaffDoor, takeOffStaff, typeNumbers } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const room = (page: Page) => page.locator("[data-staff-room]");
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog");
const id = () => "k" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);

/** A Checker in their first week, a Lead, and a talk someone wrote on a seeded game. */
async function learning(page: Page, info: TestInfo, area: string) {
  const lead = await settingsFixture(page, info, area),
    { db } = lead,
    context = page.context();
  const member = id(),
    name = "Rae " + member.slice(-6).replace(/\d/g, "x"),
    writer = id(),
    session = { id: crypto.randomUUID(), token: crypto.randomUUID() };
  const leadCookies = await context.cookies(),
    madeAt = new Date(Date.now() - 60_000),
    title = "Tips " + member;
  await db.user.create({
    data: {
      id: member,
      name,
      email: member + "@test.ruken.invalid",
      sessions: { create: { ...session, expiresAt: new Date(Date.now() + 3600_000) } },
    },
  });
  await db.user.create({ data: { id: writer, name: "Mo", email: writer + "@test.ruken.invalid" } });
  const talk = await db.talk.create({
    data: { gameId: "seed-game-orbit", userId: writer, title, body: "How do I jump?", madeAt, changedAt: madeAt },
  });
  return {
    db,
    member,
    name,
    lead: lead.id,
    talk,
    title,
    async asLearner() {
      await context.clearCookies();
      await context.addCookies([
        {
          name: "rk_session",
          url: "http://localhost:4173",
          httpOnly: true,
          value: encodeURIComponent(session.token + "." + (await makeSignature(session.token, secret))),
        },
      ]);
      await passStaffDoor(db, context, member, { id: session.id });
      await db.staffMember.update({ where: { userId: member }, data: { aloneAt: null } });
    },
    async asLead() {
      await context.clearCookies();
      await context.addCookies(leadCookies);
      await passStaffDoor(db, context, lead.id, { id: lead.sessionId }, "lead");
    },
    async finish() {
      await db.talk.deleteMany({ where: { id: talk.id } });
      await db.staffPractice.deleteMany({ where: { userId: member } });
      for (const one of [member, lead.id]) await takeOffStaff(db, one);
      await db.commandReceipt.deleteMany({ where: { userId: { in: [member, lead.id] } } });
      await db.moderationNotice.deleteMany({ where: { userId: writer } });
      await db.user.deleteMany({ where: { id: { in: [member, writer] } } });
      await lead.finish();
    },
  };
}

test("a first-week call is looked over", async ({ page }, info) => {
  const { db, lead, member, name, talk, asLearner, asLead, finish } = await learning(page, info, "886");
  try {
    await db.talkReport.create({
      data: { talkId: talk.id, userId: "seed-member-one", reason: "scam", madeAt: talk.madeAt, changedAt: talk.madeAt },
    });
    await asLearner();
    // The call is real: the talk goes.
    await openApp(page, "/staff/reports/post/talk/" + talk.id);
    await press(page, "Take it down").click();
    await card(page).getByRole("radio", { name: "It's a scam or asks for passwords" }).click();
    await card(page).getByRole("button", { name: "Take it down" }).click();
    await waitForState(room(page), "decided");
    expect((await db.talk.findUniqueOrThrow({ where: { id: talk.id } })).hiddenAt).not.toBeNull();
    await openApp(page, "/staff/first-week");
    await expect(page.getByRole("heading", { name: `Your first week, ${name}` })).toBeVisible();
    await expect(room(page)).toContainText("Waiting for someone to look it over");
    await checkPage(page);
    // Nothing here lets them look it over themselves.
    const { id: call } = await db.staffRecord.findFirstOrThrow({
      where: { actorId: member, action: "report.post.take_down" },
    });
    const own = await page.request.put("/api/staff/look-over/" + call, {
      data: { agreed: true },
      headers: { origin: "http://localhost:4173", "Idempotency-Key": crypto.randomUUID() },
    });
    expect(own.status()).toBe(404);

    await asLead();
    await plugInPad(page);
    await openApp(page, "/staff/people/" + member);
    await page.getByRole("link", { name: new RegExp(name + "'s first week") }).click();
    await expect(page).toHaveURL(`/staff/people/${member}/first-week`);
    await waitForState(room(page), "ready");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name + "'s first week");
    await pageHasSettled(page);
    await checkPage(page);
    await padReachesEverything(page);
    const row = page.getByRole("button", { name: /took a talk about Test Orbit Hop down/ });
    await row.focus();
    await pressPad(page, PAD.a);
    await pageHasSettled(page, "dialog[open]");
    await expect(card(page)).toContainText("It already counts.");
    await expect(card(page)).toContainText("How do I jump?");
    await checkPage(page);
    await padReachesEverything(page);
    await page.keyboard.press("Escape");
    await expect(row).toBeFocused();
    // Saying no asks what they would have done, and changes nothing about the talk.
    await row.click();
    await press(page, "I don't agree").click();
    await expect(card(page).getByRole("textbox")).toBeFocused();
    await press(page, "I don't agree").click();
    await expect(card(page)).toContainText("Say why first.");
    await card(page).getByRole("textbox").fill("It is only a question.");
    await page.route(
      "**/api/staff/look-over/*",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await press(page, "I don't agree").click();
    await expect(card(page).getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
    await press(page, "I don't agree").click();
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByText("Saved. They see what you would have done.")).toBeVisible();
    await expect(page.getByText("No calls to look over.")).toBeVisible();
    await expect(page.locator("[data-calls]")).toBeFocused();
    await expect(room(page)).toContainText(`didn't agree: "It is only a question."`);
    expect((await db.talk.findUniqueOrThrow({ where: { id: talk.id } })).hiddenAt).not.toBeNull();
    expect(await db.staffLookOver.findMany({ where: { recordId: call }, select: { agreed: true } })).toEqual([
      { agreed: false },
    ]);

    // The week ends, once someone says so.
    await cardGivesFocusBack(page, "Let them work alone");
    await press(page, "Let them work alone").click();
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await typeNumbers(db, page, lead);
    await press(page, `Yes, ${name} works alone`).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name + " works alone");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(press(page, "Let them work alone")).toHaveCount(0);
    expect(
      (await db.staffRecord.findMany({ where: { subjectId: member, room: "people" }, orderBy: { at: "asc" } })).map(
        ({ action }) => action,
      ),
    ).toEqual(["staff.look_over", "staff.alone"]);
  } finally {
    await finish();
  }
});

test("a practice call changes nothing", async ({ page }, info) => {
  const { db, member, talk, title, asLearner, finish } = await learning(page, info, "887");
  try {
    await db.staffRecord.create({
      data: {
        actor: "person",
        actorId: "seed-staff-lead",
        job: "lead",
        room: "reports",
        at: new Date(),
        action: "report.post.leave_up",
        subjectKind: "talk",
        subjectId: talk.id,
        why: "It asks for help.",
      },
    });
    await asLearner();
    await plugInPad(page);
    await openApp(page, "/staff/first-week");
    await press(page, "Practice").click();
    await expect(page).toHaveURL("/staff/practice");
    // The newest case is first, and the journeys beside this one make calls too.
    for (let i = 0; i < 15 && !(await page.getByText(title).count()); i++) {
      await waitForState(room(page), "ready");
      await page.locator("[data-call]").first().click();
      await press(page, "Next one").click();
    }
    await expect(page.getByText(title)).toBeVisible();
    await waitForState(room(page), "ready");
    await expect(room(page)).not.toContainText("It asks for help");
    await checkPage(page);
    await padReachesEverything(page);
    const before = await db.staffPractice.count({ where: { userId: member } });
    await press(page, "Take it down").focus();
    await pressPad(page, PAD.a);
    await waitForState(room(page), "answered");
    await expect(page.getByRole("status")).toContainText("Not the same as the team");
    await expect(page.getByRole("status")).toContainText("It asks for help");
    await expect(page.getByRole("status")).toBeFocused();
    await checkPage(page);
    // The talk is as it was, and no call waits to be looked over.
    expect(await db.talk.findUniqueOrThrow({ where: { id: talk.id } })).toEqual(talk);
    expect(await db.staffPractice.count({ where: { userId: member } })).toBe(before + 1);
    expect(await db.staffRecord.findFirst({ where: { actorId: member, NOT: { action: "practice.call" } } })).toBeNull();
    await openApp(page, "/staff/first-week");
    await expect(room(page)).toContainText(`${before + 1} done`);
    await expect(room(page)).not.toContainText("Waiting for someone");
    await checkPage(page);
  } finally {
    await finish();
  }
});
