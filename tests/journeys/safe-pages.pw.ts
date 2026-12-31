import { expect, test, type Page } from "@playwright/test";
import { openApp } from "../support/phone.ts";
import { player, playing } from "../support/playing.ts";

/** What the browser refused on a page, as it says it itself. */
const refusals = (page: Page) => {
  const said: string[] = [];
  page.on("console", line => {
    if (/content.security.policy/i.test(line.text())) said.push(line.text());
  });
  return said;
};

test("Ruken's own pages load all they need under their own rules, and run no script that isn't theirs", async ({
  page,
}) => {
  const said = refusals(page);
  for (const path of ["/", "/feed", "/g/test-orbit-hop", "/search", "/privacy", "/sign-in", "/no-such-page"])
    await openApp(page, path);
  expect(said).toEqual([]);
  const rules = (await page.request.get("/privacy")).headers();
  expect(rules["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(rules["x-content-type-options"]).toBe("nosniff");
  expect(rules["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  // What a hole in a page would let someone write into it.
  await page.evaluate(() => {
    const image = document.createElement("div");
    image.innerHTML = `<img src="data:," onerror="document.body.dataset.ran = 'yes'">`;
    const script = document.createElement("script");
    script.textContent = "document.body.dataset.ran = 'yes'";
    document.body.append(image, script);
  });
  await expect.poll(() => said.length).toBeGreaterThanOrEqual(2);
  await expect(page.locator("body")).not.toHaveAttribute("data-ran", "yes");
});

test("a game opens only in its frame, brings in nothing from elsewhere, and can't become another page", async ({
  page,
}) => {
  const who = await player(page);
  try {
    await openApp(page, "/play/test-orbit-hop");
    const frame = await playing(page),
      address = (await frame.getAttribute("src"))!,
      inside = frame.contentFrame().locator("body");
    const alone = await page.context().newPage();
    expect((await alone.goto(address))!.status()).toBe(403);
    await expect(alone.locator("body")).toContainText("This game opens on Ruken.");
    await alone.close();

    const asked: string[] = [];
    await page.context().route("https://elsewhere.example/**", route => {
      asked.push(route.request().url());
      return route.fulfill({ body: "elsewhere", contentType: "text/html" });
    });
    const failed = await inside.evaluate(async () => {
      const brings = (tag: "img" | "script") =>
        new Promise<string>(done => {
          const one = document.createElement(tag);
          one.onload = () => done("loaded");
          one.onerror = () => done("refused");
          one.src = "https://elsewhere.example/" + tag;
          document.body.append(one);
        });
      const fetched = await fetch("https://elsewhere.example/fetch", { mode: "no-cors" }).then(
        () => "loaded",
        () => "refused",
      );
      return [await brings("img"), await brings("script"), fetched];
    });
    expect(failed).toEqual(["refused", "refused", "refused"]);
    const said = refusals(page);
    await inside.evaluate(() => void (location.href = "https://elsewhere.example/sign-in"));
    await expect.poll(() => said.some(line => line.includes("frame-src"))).toBe(true);
    expect(asked).toEqual([]);
  } finally {
    await who.cleanup();
  }
});
