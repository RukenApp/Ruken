import { expect, test } from "@playwright/test";
import { settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { words as computers } from "../../src/lib/words/computers/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";

test("Where you're signed in manages browser sessions and CLI computers approved through /me/link", async ({
  page,
  request,
}, info) => {
  const { db, id, sessionId, button, another, finish } = await settingsFixture(page, info, "617");
  const w = settingsWords,
    link = computers;
  try {
    const other = await another("iPhone");
    await another("iPad");
    const start = await request.post("/api/v1/sign-in/start", { data: { name: "Studio laptop" } });
    expect(start.status()).toBe(200);
    const { link: url, code, deviceSecret } = await start.json();
    const away = await request.get(url, { maxRedirects: 0 });
    expect(away.status()).toBe(303);
    expect(new URL(away.headers().location!, url).searchParams.get("next")).toBe("/me/link?code=" + code);
    await openApp(page, "/me/link");
    const entry = page.getByRole("textbox", { name: link.code });
    await entry.fill(code);
    await entry.press("Enter");
    await expect(page).toHaveURL("/me/link?code=" + code);
    await expect(page.getByText(code)).toBeVisible();
    await expect(page.getByText(link.named("Studio laptop"))).toBeVisible();
    await button(link.yes).click();
    await expect(page.getByText(link.done)).toBeVisible();
    const result = await request.post("/api/v1/sign-in/finish", { data: { code, deviceSecret } });
    expect(result.status()).toBe(200);
    const headers = { authorization: "Bearer " + (await result.json()).key };
    expect((await request.get("/api/v1/me", { headers })).status()).toBe(200);
    await button(link.see).click();
    await expect(page.getByText(w.here, { exact: true })).toBeVisible();
    await expect(button(w.signOut)).toHaveCount(2);
    await page.locator(".device").filter({ hasText: w.device.phone }).getByRole("button").click();
    await expect(button(w.signOut)).toHaveCount(1);
    expect(await db.session.findUnique({ where: { id: other.id } })).toBeNull();
    await button(w.others).click();
    await expect(page.getByText(w.out)).toBeVisible();
    expect(await db.session.findMany({ where: { userId: id }, select: { id: true } })).toEqual([{ id: sessionId }]);
    await button(w.rename).click();
    const name = page.getByLabel(w.itsName).and(page.locator("input"));
    await name.fill("Discard this");
    await button(w.cancelRename).click();
    await expect(name).toBeHidden();
    await button(w.rename).click();
    await expect(name).toHaveValue("Studio laptop");
    await name.fill("Desk");
    await button(words.cookies.save).click();
    await expect(page.getByText("Desk", { exact: true })).toBeVisible();
    expect((await db.computerKey.findFirstOrThrow({ where: { userId: id } })).name).toBe("Desk");
    await button(w.remove).click();
    await expect(page.getByText(w.removed)).toBeVisible();
    expect((await request.get("/api/v1/me", { headers })).status()).toBe(401);
    await expect(button(w.signOut)).toHaveCount(0);
    await button(words.common.done).click();
    await button(w.signOut).click();
    await expect(page).toHaveURL("/feed");
    expect(await db.session.count({ where: { userId: id } })).toBe(0);
  } finally {
    await finish();
  }
});
