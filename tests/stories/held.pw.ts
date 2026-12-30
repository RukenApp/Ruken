// The staff rooms, where the catalogue test cannot see: what has the focus stays in sight, and comes back to the button
// pressed. The addresses it sends to are held open or answered here, as the catalogue has no server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { contrast, MIN_CONTRAST } from "../../src/features/profiles/themes.ts";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);
const PHONE = { width: 360, height: 640 },
  COMPUTER = { width: 1440, height: 900 };

async function open(
  page: Page,
  name: string,
  size: { width: number; height: number } = PHONE,
  title = "Staff",
): Promise<void> {
  const story = entries.find(entry => entry.type === "story" && entry.title === title && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
const card = (page: Page, id: string) => page.locator(`[data-held="${id}"]`);
const button = (where: Page | Locator, name: string) => where.getByRole("button", { name, exact: true });

/** Opens every picture once, as a person has to before they can let one show. */
async function openPictures(page: Page) {
  const blurred = page.locator("[data-held] [data-blur=on]");
  for (let left = await blurred.count(); left; left--) {
    await blurred.first().click();
    await expect(blurred).toHaveCount(left - 1);
  }
}

/** The focused control of a card, and how far it reaches under the top row or the row of buttons. */
const hidden = (page: Page) =>
  page.evaluate(() => {
    const at = document.activeElement!;
    if (!at.closest("[data-held]")) return null;
    const box = at.getBoundingClientRect(),
      bar = document.querySelector(".bar")!.getBoundingClientRect();
    const top = document.querySelector("header")!.getBoundingClientRect();
    return {
      name: at.textContent!.trim(),
      under: Math.max(0, Math.round(box.bottom - bar.top), Math.round(top.bottom - box.top)),
    };
  });

for (const size of [PHONE, { width: 360, height: 800 }, COMPUTER])
  test(`no control that takes the focus is behind the row of buttons at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await open(page, "Held picked", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen = [];
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press(key);
        const at = await hidden(page);
        if (at) seen.push(at);
      }
      expect(seen.length).toBeGreaterThan(10);
      expect(
        seen.filter(({ under }) => under),
        key,
      ).toEqual([]);
    }
  });

for (const size of [PHONE, { width: 844, height: 390 }, { width: 844, height: 320 }, COMPUTER])
  test(`no control of an account is left behind the top row at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "AccountPage suspended twice", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen = [];
      for (let i = 0; i < 24; i++) {
        await page.keyboard.press(key);
        const at = await page.evaluate(() => {
          const focused = document.activeElement!;
          return (
            focused.closest("main") && {
              name: focused.textContent!.trim(),
              under: Math.max(
                0,
                Math.round(
                  document.querySelector("header")!.getBoundingClientRect().bottom -
                    focused.getBoundingClientRect().top,
                ),
              ),
            }
          );
        });
        if (at) seen.push(at);
      }
      expect(seen.length).toBeGreaterThan(10);
      expect(
        seen.filter(({ under }) => under),
        key,
      ).toEqual([]);
    }
  });

test("the button that brings up the row of buttons moves clear of it", async ({ page }) => {
  await open(page, "Held shown");
  const pick = button(card(page, "photo"), "Pick");
  await pick.focus();
  // At the very foot of the window, where the row comes up.
  await pick.evaluate(el => scrollBy(0, el.getBoundingClientRect().bottom - innerHeight + 2));
  await page.keyboard.press("Space");
  await expect(pick).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await hidden(page))?.under).toBe(0);
});

test("the gamepad shows its ring on the next reason after a tap", async ({ page }) => {
  await plugInPad(page);
  await open(page, "Held keep out");
  const reasons = page.getByRole("dialog").getByRole("radio");
  await reasons.nth(1).click();
  await expect(reasons.nth(1)).toBeChecked();
  await pressPad(page, PAD.down);
  await expect(reasons.nth(2)).toBeFocused();
  await expect(reasons.nth(2)).toHaveCSS("outline-style", "solid");
  expect(await reasons.nth(2).evaluate(el => el.matches(":focus-visible"))).toBe(true);
  await expect(reasons.nth(1)).toBeChecked();
  await pressPad(page, PAD.a);
  await expect(reasons.nth(2)).toBeChecked();
});

test("closing the question goes back to the button that asked it", async ({ page }) => {
  await open(page, "Held picked");
  await openPictures(page);
  for (const asked of [
    button(card(page, "link"), "Keep it out"),
    button(page, "Let them all show"),
    button(page, "Keep them all out"),
  ]) {
    await asked.click();
    await button(page.getByRole("dialog"), "Close").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(asked).toBeFocused();
  }
});

test("only the button pressed says Saving, and a press that fails goes back to it", async ({ page }) => {
  let answer = () => {};
  await page.route("**/api/staff/held/*", async route => {
    await new Promise<void>(done => {
      answer = done;
    });
    await route.fulfill({ status: 500 });
  });
  await open(page, "Held picked");
  const link = card(page, "link"),
    saving = page.getByText("Saving…");
  const fail = async () => {
    await expect(saving).toHaveCount(1);
    await expect
      .poll(() => {
        answer();
        return saving.count();
      })
      .toBe(0);
  };

  const show = link.locator("button").nth(1),
    keep = link.locator("button").nth(2);
  await show.click();
  await expect(show).toHaveText("Saving…");
  await expect(keep).toHaveText("Keep it out");
  await expect(keep).toBeDisabled();
  await fail();
  await expect(link.getByRole("alert")).toBeVisible();
  await expect(button(link, "Let it show")).toBeFocused();

  await keep.click();
  const why = page.getByRole("dialog");
  await expect(why).toContainText("A link on Fast Frog's page");
  await why.getByRole("radio").first().click();
  await button(why, "Keep it out").click();
  await expect(keep).toHaveText("Saving…");
  await expect(show).toHaveText("Let it show");
  await fail();
  await expect(button(link, "Keep it out")).toBeFocused();

  // For many, the one pressed is under the list, and no card says it.
  await openPictures(page);
  await button(page, "Let them all show").click();
  await button(page.getByRole("dialog"), "Let them all show").click();
  await expect(page.locator(".bar button", { hasText: "Saving…" })).toHaveCount(1);
  await expect(saving).toHaveCount(1);
});

const flagged = (page: Page, id = "flag") => page.locator(`[data-flagged-post="${id}"]`);

test("a post is taken down for the reason a person picks, and the card says so", async ({ page }) => {
  const sent: { body: unknown; key: string | undefined }[] = [];
  await page.route("**/api/staff/posts/talk/flag", async route => {
    sent.push({ body: route.request().postDataJSON(), key: route.request().headers()["idempotency-key"] });
    await (sent.length === 1 ? route.abort() : route.fulfill({ json: { hidden: true } }));
  });
  await open(page, "Held AI isn't sure");
  const post = flagged(page),
    take = button(post, "Take it down"),
    why = page.getByRole("dialog");
  await take.click();
  // It opens with what our AI saw, and a person may say otherwise.
  await expect(why.getByRole("radio", { name: "It's a scam or asks for passwords" })).toBeChecked();
  await button(why, "Close").click();
  await expect(why).toHaveCount(0);
  await expect(take).toBeFocused();
  expect(sent).toEqual([]);
  const decide = async () => {
    await take.click();
    await why.getByRole("radio", { name: "It's mean or hateful" }).click();
    await button(why, "Take it down").click();
  };
  await decide();
  await expect(post.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  await expect(take).toBeFocused();
  await decide();
  await expect(post).toHaveAttribute("data-state", "down");
  await expect(post.getByRole("status")).toBeFocused();
  await expect(post.getByRole("button")).toHaveCount(0);
  expect(sent.map(({ body }) => body)).toEqual(
    Array(2).fill({ action: "take-down", reason: "hateful", version: "sample" }),
  );
  // The same press sent again is one press.
  expect(sent[0]!.key).toBe(sent[1]!.key);
});

const needs = (page: Page, id = "care") => page.locator(`[data-care="${id}"]`);

test("our message to someone who may need help is read before it goes, and a press that fails goes back to its button", async ({
  page,
}) => {
  let status = 500;
  const sent: unknown[] = [];
  await page.route("**/api/staff/held/care", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status });
  });
  await open(page, "Held someone may need help");
  const one = needs(page),
    send = button(one, "Send them our message"),
    sure = page.getByRole("dialog", { name: "Send this message?" });
  await expect(page.locator("article").first()).toHaveAttribute("data-care", "care");
  await send.click();
  await expect(sure).toContainText("It goes to their inbox. Only they can read it.");
  await expect(sure).toContainText("call or text 988");
  await expect(sure).not.toContainText("Kids Help Phone");
  await button(sure, "Close").click();
  await expect(send).toBeFocused();
  expect(sent).toEqual([]);
  const yes = async () => {
    await send.click();
    await button(sure, "Send them our message").click();
  };
  await yes();
  await expect(one.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
  await expect(send).toBeFocused();
  status = 204;
  await yes();
  await expect(one).toHaveAttribute("data-state", "sent");
  await expect(one.getByRole("status")).toHaveText("Sent. It's in their inbox. Look again tomorrow.");
  await expect(one.getByRole("status")).toBeFocused();
  await expect(one.getByRole("button")).toHaveCount(0);
  expect(sent).toEqual(Array(2).fill({ do: "care-write" }));
});

test("what a call to 911 needs shows only after a press, and goes when the page is left", async ({ page }) => {
  await page.route("**/api/staff/held/care", route =>
    route.fulfill({ json: { phone: "+1 312 555 0142", place: null } }),
  );
  await open(page, "Held someone may need help");
  const one = needs(page),
    show = button(one, "Show what 911 needs"),
    facts = one.locator("dl");
  await expect(facts).toHaveCount(0);
  await show.click();
  await expect(facts).toBeFocused();
  await expect(facts).toContainText("+1 312 555 0142");
  await expect(facts).toContainText("Not known");
  await expect(button(one, "Send them our message")).toBeEnabled();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
  await expect(facts).toHaveCount(0);
  await expect(show).toBeVisible();
});

test("a post of someone who may need help can come down, and our message can still go", async ({ page }) => {
  await page.route("**/api/staff/posts/reply/carereply", route => route.fulfill({ json: { hidden: true } }));
  await open(page, "Held someone may need help");
  const one = needs(page),
    why = page.getByRole("dialog", { name: "Why take it down?" });
  await expect(button(one, "Leave it up")).toBeVisible();
  await button(one, "Take it down").click();
  // Our AI saw nothing wrong with the post, so no reason is picked.
  await expect(why.getByRole("radio", { checked: true })).toHaveCount(0);
  await why.getByRole("radio", { name: "Something else" }).click();
  await button(why, "Take it down").click();
  await expect(one.getByRole("status")).toHaveText("Taken down. We told them why. You can still send the message.");
  await expect(one.getByRole("status")).toBeFocused();
  for (const name of ["Take it down", "Leave it up", "Lock it: it could harm a child"])
    await expect(button(one, name)).toHaveCount(0);
  for (const name of ["Send them our message", "No message needed"]) await expect(button(one, name)).toBeEnabled();
});

test("while nobody can lock words, a card about someone who may need help says whom to tell, and our message can still go", async ({
  page,
}) => {
  const down = "Could it harm a child? Copy its address, take it down, then tell the owner now.",
    downOwner =
      "Could it harm a child? Copy its address, take it down, then report it to the national tip line. You can still open that address.";
  for (const [story, up, hidden] of [
    [
      "Held someone may need help, no lock yet",
      down,
      "Could it harm a child? Copy its address, then tell the owner now.",
    ],
    [
      "Held someone may need help, no lock yet, owner",
      downOwner,
      "Could it harm a child? Report it to the national tip line now.",
    ],
  ] as const) {
    await open(page, story);
    await expect(button(needs(page), "Take it down"), story).toHaveAccessibleDescription(up);
    await expect(needs(page)).toContainText("/staff/reports/post/reply/carereply");
    // One that is hidden already has nothing to take down here.
    await expect(needs(page, "care-hidden"), story).toContainText(hidden);
    for (const id of ["care", "care-hidden"]) {
      await expect(button(needs(page, id), "Lock it: it could harm a child")).toHaveCount(0);
      await expect(button(needs(page, id), "Send them our message")).toBeEnabled();
    }
    // A picture keeps its lock, and what can't be shown has nothing to say about.
    await expect(button(needs(page, "care-picture"), "Lock it: it could harm a child")).toBeVisible();
    await expect(needs(page, "care-gone")).not.toContainText("Could it harm a child?");
  }
});
test("a card about someone who may need help says what became of the post, and their own is for somebody else", async ({
  page,
}) => {
  await open(page, "Held someone may need help");
  await expect(needs(page, "care-gone")).toContainText("We can't show it here.");
  await expect(needs(page, "care-hidden")).toContainText("It doesn't show on Ruken now.");
  for (const id of ["care-gone", "care-hidden"]) await expect(button(needs(page, id), "Leave it up")).toHaveCount(0);
  await expect(needs(page, "care-picture")).toContainText("It was changed after our AI saw it.");
  await expect(needs(page, "care-picture")).toContainText("We sent them our message");
  await expect(needs(page, "care-picture").locator("[data-blur=on]")).toHaveCount(1);
  await expect(needs(page, "care-own").getByRole("button")).toHaveCount(0);
});

test("a post somebody else decided says so, and a flood is closed with one press", async ({ page }) => {
  await page.route("**/api/staff/posts/talk/flag", route => route.fulfill({ status: 409 }));
  await page.route("**/api/staff/held/flood", route => route.fulfill({ status: 204 }));
  await open(page, "Held AI isn't sure");
  await button(flagged(page), "Leave it up").click();
  await expect(flagged(page).getByRole("status")).toHaveText(
    "This one isn't waiting any more. Someone decided it, or its owner changed it.",
  );
  await expect(flagged(page).getByRole("status")).toBeFocused();
  const flood = page.locator('[data-flood="flood"]');
  await button(flood, "I've looked").click();
  await expect(flood.getByRole("status")).toHaveText("Done. It's in the record.");
  await expect(flood.getByRole("status")).toBeFocused();
});

test("a name, a line or a link our AI asks about has the calls it needs, and an address is only looked at", async ({
  page,
}) => {
  const sent: unknown[] = [],
    label = (id: string) => page.locator(`[data-flagged-label="${id}"]`);
  await page.route("**/api/staff/held/*", route => {
    sent.push([route.request().url().split("/").at(-1), route.request().postDataJSON()]);
    return route.fulfill({ status: 204 });
  });
  const says = async (id: string, text: string) => {
    await expect(label(id).getByRole("status")).toHaveText(text);
    await expect(label(id).getByRole("status")).toBeFocused();
  };
  await open(page, "Held names and lines");
  await expect(label("name-hidden")).toContainText("Hidden by our AI until a person looks");
  await expect(label("name")).not.toContainText("Hidden by our AI");
  await expect(label("name").getByRole("link", { name: "Open their account" })).toHaveAttribute(
    "href",
    /^\/staff\/accounts\//,
  );
  await button(label("name"), "Leave it up").click();
  await says("name", "Left up.");
  await button(label("line"), "Take it down").click();
  await button(page.getByRole("dialog"), "Take it down").click();
  await says("line", "Taken down. We told them why.");
  await button(label("name-hidden"), "Put it back").click();
  await says("name-hidden", "It's back up. We told them.");
  await expect(label("handle")).toContainText("We don't hide an address. If it breaks a rule, act on the account.");
  await expect(label("handle")).not.toContainText("harm a child");
  await button(label("handle"), "I've looked").click();
  await says("handle", "Done. It's in the record.");
  await expect(label("line-own")).toContainText("This is yours, so someone else decides.");
  await expect(label("line-own").getByRole("button")).toHaveCount(0);
  // A private message is here only while it is hidden, and staff read no other one of that chat.
  await expect(label("message")).toContainText(
    "It's from a private chat between a player and a maker. You see only this message.",
  );
  await expect(label("message")).toContainText("Hidden by our AI until a person looks");
  await expect(button(label("message"), "Leave it up")).toHaveCount(0);
  // So the card that asks why something comes down, and says that its writer can ask us once to look again, never opens for one.
  await expect(button(label("message"), "Take it down")).toHaveCount(0);
  await button(label("message"), "Keep it hidden").click();
  await says("message", "It stays hidden. We told them why.");
  // A link has the reasons of a link, and nobody has to open it.
  await expect(label("link")).toContainText("Don't open it if it could harm a child. Lock it instead.");
  await expect(label("link").getByRole("link", { name: "example.com" })).toHaveCount(0);
  await button(label("link"), "Take it down").click();
  await expect(
    page.getByRole("dialog").getByRole("radio", { name: "It's a scam or asks for passwords" }),
  ).toBeChecked();
  await page.getByRole("dialog").getByRole("radio", { name: "That site isn't safe" }).click();
  await button(page.getByRole("dialog"), "Take it down").click();
  await says("link", "Taken down. We told them why.");
  expect(sent).toEqual([
    ["name", { do: "leave-up" }],
    ["line", { do: "take-down", reason: "scam" }],
    ["name-hidden", { do: "put-back" }],
    ["handle", { do: "seen" }],
    ["message", { do: "keep-hidden" }],
    ["link", { do: "take-down", reason: "unsafe" }],
  ]);
});

test("a picture our AI asks about is seen before it is left up, and is taken down or locked in words of its own", async ({
  page,
}) => {
  const sent: unknown[] = [],
    photo = page.locator('[data-flagged-label="photo-up"]'),
    banner = page.locator('[data-flagged-label="banner-up"]'),
    dialog = page.getByRole("dialog");
  await page.route("**/api/staff/held/*", route => {
    sent.push([route.request().url().split("/").at(-1), route.request().postDataJSON()]);
    return route.fulfill({ status: 204 });
  });
  await open(page, "Held pictures AI asks about");
  await expect(card(page, "hidden")).toContainText("Hidden by our AI until a person looks");
  await expect(photo).toContainText("It shows nudity or sex");
  await expect(photo).not.toContainText("Hidden by our AI");
  // It can come down without a look, and never stay up without one.
  await expect(button(photo, "Take it down")).toBeEnabled();
  for (const label of [photo, banner]) {
    await expect(button(label, "Leave it up")).toBeDisabled();
    await label.locator("[data-blur=on]").click();
    await expect(button(label, "Leave it up")).toBeEnabled();
  }
  await button(photo, "Take it down").click();
  await expect(dialog.getByRole("radio", { name: "It shows nudity or sex" })).toBeChecked();
  await expect(dialog).toContainText("This deletes it.");
  await expect(dialog.getByRole("radio", { name: "That site isn't safe" })).toHaveCount(0);
  await button(dialog, "Take it down").click();
  await expect(photo.getByRole("status")).toHaveText("Taken down. We told them why.");
  await expect(photo.getByRole("status")).toBeFocused();
  // Nothing looked at this one, and no words of an answer say otherwise.
  await expect(banner).toContainText("Our AI didn't look at this one, so a person has to.");
  await expect(banner.locator("[data-ai]")).toHaveCount(0);
  await button(banner, "Leave it up").click();
  await expect(banner.getByRole("status")).toHaveText("Left up.");
  await open(page, "Held pictures AI asks about");
  await button(photo, "Lock it: it could harm a child").click();
  await expect(dialog).toContainText("Pixel Fern's picture");
  await expect(dialog).toContainText(
    "We lock it, so nobody but the owner of Ruken can see it. It isn't deleted, and we don't tell the account.",
  );
  await button(dialog, "Yes, lock it").click();
  await expect(photo.getByRole("status")).toHaveText("Locked. It's first in the owner's list. Tell them now.");
  // A lock goes by the picture's own check, and the rest by its card.
  expect(sent).toEqual([
    ["photo-up", { do: "take-down", reason: "sexual" }],
    ["banner-up", { do: "leave-up" }],
    ["samplephoto", { do: "lock" }],
  ]);
  // A picture's lock doesn't wait for the day that a post's lock opens.
  await open(page, "Held pictures AI asks about, no lock on posts yet");
  await expect(button(photo, "Lock it: it could harm a child")).toBeVisible();
  await expect(photo).not.toContainText("Could it harm a child?");
  await button(photo, "Take it down").click();
  await expect(dialog).toContainText('go back and press "Lock it: it could harm a child" instead');
});

test("someone whose name or line is hidden reads that in their editor, and what they can do", async ({ page }) => {
  const editor = "Profiles/PageEditor",
    again = page.getByRole("button", { name: "Ask us to look again" });
  await page.route(/\/api\/appeals\?/, route => route.fulfill({ json: { state: "open" } }));
  await open(page, "name and line hidden", PHONE, editor);
  await expect(page.getByRole("link", { name: "Name. Hidden until a person looks" })).toContainText(
    "Hidden until a person looks",
  );
  await expect(page.locator('[data-check="down"]')).toContainText("Taken down");
  await expect(page.locator("[data-check]")).toHaveCount(2);
  await open(page, "name hidden", PHONE, editor);
  await expect(page.locator('[data-check="waits"]')).toContainText(
    "We hid your name until a person looks. You can pick a new one now.",
  );
  await expect(again).toHaveCount(0);
  await open(page, "line taken down", PHONE, editor);
  await expect(page.locator('[data-check="down"]')).toContainText(
    "We took your line down. You can write a new one now.",
  );
  // A person decided this one, so another can look.
  await expect(again).toBeVisible();
  await open(page, "name", PHONE, editor);
  await expect(page.locator("[data-check]")).toHaveCount(0);
});

test("a card about someone who posted a lot opens their account, or says that it is gone", async ({ page }) => {
  await open(page, "Held AI isn't sure");
  const there = page.locator('[data-flood="flood"]'),
    old = page.locator('[data-flood="flood-old"]'),
    gone = "This account is gone.";
  await expect(there.getByRole("link", { name: "Open their account" })).toHaveAttribute("href", /^\/staff\/accounts\//);
  await expect(there).not.toContainText(gone);
  await expect(old.getByRole("link")).toHaveCount(0);
  await expect(old).toContainText(gone);
  await expect(button(old, "I've looked")).toBeVisible();
});

test("a press that failed isn't read as part of the red button about harm to a child", async ({ page }) => {
  for (const story of ["FlaggedPosts failed", "FlaggedPosts limited", "HiddenPosts failed", "PostCase failed"]) {
    await open(page, story);
    const wrong = page.getByRole("alert").first(),
      harm = button(page, "Lock it: it could harm a child").first();
    await expect(wrong, story).toBeVisible();
    // Another colour, and a box of its own.
    const look = (line: Locator) =>
      line.evaluate(el => {
        const { color, backgroundColor } = getComputedStyle(el);
        return { color, backgroundColor };
      });
    const [one, other] = [await look(wrong), await look(harm)];
    expect(one.color, story).not.toBe(other.color);
    expect(one.backgroundColor, story).not.toBe(other.backgroundColor);
  }
});

test("a post that stays hidden says that we told the people who reported it only when somebody did", async ({
  page,
}) => {
  for (const [story, says] of [
    ["HiddenPosts kept", "It stays hidden. We told the people who reported it."],
    ["HiddenPosts kept, nobody reported it", "It stays hidden. We told the writer why."],
  ] as const) {
    await open(page, story);
    await expect(page.locator("[data-hidden-post]").first().getByRole("status"), story).toHaveText(says);
  }
});

test("a post our AI isn't sure about says so once", async ({ page }) => {
  await open(page, "Held AI isn't sure");
  expect((await flagged(page, "flag-reply").innerText()).match(/(not|wasn't) sure/gi)).toHaveLength(1);
});

test("the main button on a post goes the way our AI is sure of, and neither is one when it isn't, or when it said nothing", async ({
  page,
}) => {
  await open(page, "Held AI isn't sure");
  await expect(button(flagged(page), "Take it down")).toHaveClass(/main/);
  await expect(button(flagged(page), "Leave it up")).toHaveClass(/quiet/);
  for (const name of ["Take it down", "Leave it up"])
    await expect(button(flagged(page, "flag-reply"), name)).toHaveClass(/quiet/);
  // On a reported post, what it said after the report decides.
  for (const [story, down, leave] of [
    ["PostCase AI both times", /main/, /quiet/],
    ["PostCase AI not sure", /quiet/, /quiet/],
    ["PostCase AI sure", /quiet/, /main/],
    ["PostCase review ready", /quiet/, /quiet/],
  ] as const) {
    await open(page, story);
    await expect(button(page, "Take it down"), story).toHaveClass(down);
    await expect(button(page, "Leave it up"), story).toHaveClass(leave);
  }
});

/** The posts that a person can lock, each with the story it is in, what it sends and the button. */
const LOCKS = [
  [
    "Held AI isn't sure",
    "[data-flagged-post=flag]",
    { room: "held", kind: "talk", id: "flag", version: "sample" },
    "Written by Pebble",
  ],
  [
    "Held AI isn't sure",
    "[data-hidden-post=post]",
    { room: "held", kind: "review", id: "hiddenreview", version: "sample" },
    "Written by Pebble",
  ],
  [
    "PostCase review ready",
    "[data-staff-room=reports] aside",
    { room: "reports", kind: "review", id: "sample", version: "sample" },
    "Written by Pebble",
  ],
  [
    "Held names and lines",
    "[data-flagged-label=name]",
    { room: "held", kind: "name", id: "sample", version: "sample" },
    "A name",
  ],
  [
    "Held names and lines",
    "[data-flagged-label=link]",
    { room: "held", kind: "link", id: "samplelink", version: "sample" },
    "A link",
  ],
  [
    "Held names and lines",
    "[data-flagged-label=message]",
    { room: "held", kind: "message", id: "samplemessage", version: "sample" },
    "A private message",
  ],
  [
    "HelpCase ready",
    "[data-help-case] aside",
    { room: "reports", kind: "message", id: "example", version: "2026-12-18T12:00:00.000Z" },
    "Written by Pixel Fern",
  ],
] as const;
const openLock = (page: Page, story: string) =>
  open(page, story, PHONE, story.startsWith("HelpCase") ? "GetHelp" : "Staff");
for (const [story, where, body, about] of LOCKS)
  test(`a post is locked after one question, and a press that fails goes back to its button: ${story} ${where}`, async ({
    page,
  }) => {
    let status = 500;
    const sent: unknown[] = [],
      post = page.locator(where),
      lock = button(post, "Lock it: it could harm a child"),
      sure = page.getByRole("dialog", { name: "Could it harm a child?" });
    await page.route("**/api/staff/child-safety", route => {
      sent.push(route.request().postDataJSON());
      return route.fulfill({ status });
    });
    await openLock(page, story);
    // It is the first of its buttons, and none of the others.
    await expect(post.getByRole("button").first()).toHaveText("Lock it: it could harm a child");
    await lock.click();
    await expect(sure).toContainText(about);
    await expect(sure).toContainText(
      "We hide it and keep its words, so nobody but the owner of Ruken can read it. We don't tell the writer why.",
    );
    await expect(sure).toContainText("The owner reports it.");
    await expect(sure.getByRole("radio")).toHaveCount(0);
    await button(sure, "Close").click();
    await expect(lock).toBeFocused();
    expect(sent).toEqual([]);
    for (const [answer, says] of [
      [500, "We couldn’t confirm your decision. Try again."],
      [429, "You've done that a lot. Wait a little, then try again."],
    ] as const) {
      status = answer;
      await lock.click();
      await button(sure, "Yes, lock it").click();
      await expect(post.getByRole("alert")).toHaveText(says);
      await expect(lock).toBeFocused();
    }
    status = 204;
    await lock.click();
    await button(sure, "Yes, lock it").click();
    await expect(post.getByRole("status")).toHaveText("Locked. It's first in the owner's list. Tell them now.");
    await expect(post.getByRole("status")).toBeFocused();
    await expect(lock).toHaveCount(0);
    expect(sent).toEqual(Array(3).fill(body));
  });

test("a post that was changed or decided before it was locked says so", async ({ page }) => {
  await page.route("**/api/staff/child-safety", route => route.fulfill({ status: 409 }));
  for (const [story, where, says] of [
    [LOCKS[0][0], LOCKS[0][1], "This one isn't waiting any more. Someone decided it, or its owner changed it."],
    [LOCKS[2][0], LOCKS[2][1], "Something changed. Open it again to see the latest."],
    [LOCKS[6][0], LOCKS[6][1], "Something changed. Open it again to see the latest."],
  ] as const) {
    await openLock(page, story);
    await button(page.locator(where), "Lock it: it could harm a child").click();
    await button(page.getByRole("dialog"), "Yes, lock it").click();
    await expect(page.locator(where).getByRole("status")).toHaveText(says);
    await expect(page.locator(where).getByRole("status")).toBeFocused();
  }
});

test("a post that is hidden while our file storage is down says so, and never that the Owner has it", async ({
  page,
}) => {
  await page.route("**/api/staff/child-safety", route => route.fulfill({ status: 202 }));
  const staff = "It's hidden. The owner gets it as soon as our file storage works. Tell them now.",
    owner = "It's hidden. You get it in Child safety as soon as our file storage works.";
  for (const [story, where, says] of [
    ...LOCKS.map(([story, where]) => [story, where, staff] as const),
    ["Held AI isn't sure owner", LOCKS[0][1], owner],
    ["Held AI isn't sure owner", LOCKS[1][1], owner],
    ["PostCase owner", LOCKS[2][1], owner],
  ] as const) {
    await openLock(page, story);
    await button(page.locator(where), "Lock it: it could harm a child").click();
    await button(page.getByRole("dialog"), "Yes, lock it").click();
    await expect(page.locator(where).getByRole("status")).toHaveText(says);
    await expect(page.locator(where).getByRole("status")).toBeFocused();
    await expect(button(page.locator(where), "Lock it: it could harm a child")).toHaveCount(0);
  }
});

test("the Owner reads that they report a locked post themselves", async ({ page }) => {
  await page.route("**/api/staff/child-safety", route => route.fulfill({ status: 204 }));
  for (const [story, where] of [
    ["Held AI isn't sure owner", LOCKS[0][1]],
    ["Held AI isn't sure owner", LOCKS[1][1]],
    ["PostCase owner", LOCKS[2][1]],
  ] as const) {
    await open(page, story);
    await button(page.locator(where), "Lock it: it could harm a child").click();
    await expect(page.getByRole("dialog")).toContainText("You report it from Child safety.");
    await button(page.getByRole("dialog"), "Yes, lock it").click();
    await expect(page.locator(where).getByRole("status")).toHaveText("Locked. It's in Child safety, ready to report.");
  }
});

test("while nobody can lock a private message, its report says to leave it as it is until the owner knows", async ({
  page,
}) => {
  for (const [story, says] of [
    ["HelpCase no lock yet", "Could it harm a child? Leave it as it is. Copy its address, then tell the owner now."],
    [
      "HelpCase no lock yet, owner",
      "Could it harm a child? Report it to the national tip line first. Then take it down.",
    ],
  ] as const) {
    await openLock(page, story);
    await expect(button(page, "Lock it: it could harm a child")).toHaveCount(0);
    await expect(page.locator("main aside code"), story).toHaveText("/staff/reports/help/example");
    for (const name of ["Take it down", "Leave it up"])
      await expect(button(page, name), story).toHaveAccessibleDescription(says);
    await button(page, "Take it down").click();
    await expect(button(page.getByRole("dialog"), "Take it down"), story).toHaveAccessibleDescription(says);
  }
});

test("a post has no lock when it isn't theirs to decide or has no words, and the card that asks why names the lock", async ({
  page,
}) => {
  await open(page, "Held AI isn't sure");
  for (const where of ["[data-flagged-post=flag-own]", "[data-hidden-post=own]"])
    await expect(page.locator(where)).not.toContainText("harm a child");
  for (const story of ["PostCase own", "PostCase only stars"]) {
    await open(page, story);
    await expect(page.locator("aside"), story).not.toContainText("harm a child");
  }
  await button(page, "Take it down").click();
  await expect(page.getByRole("dialog")).not.toContainText("harm a child");
  for (const story of ["Held take a post down", "PostCase take down"]) {
    await open(page, story);
    await expect(button(page.getByRole("dialog"), "Take it down"), story).toHaveAccessibleDescription(
      'If it could harm a child, go back and press "Lock it: it could harm a child" instead.',
    );
  }
});

test("while nobody can lock a post there is no lock, and every button says what to do when it could harm a child", async ({
  page,
}) => {
  const up = "Could it harm a child? Copy its address, take it down, then tell the owner now.",
    hidden = "Could it harm a child? Don't press these. It stays hidden. Tell the owner now.";
  const upOwner =
      "Could it harm a child? Copy its address, take it down, then report it to the national tip line. You can still open that address.",
    hiddenOwner = "Could it harm a child? Don't press these. It stays hidden. Report it to the national tip line now.";
  const noLock = () =>
    expect(
      button(
        page.locator("[data-flagged-post], [data-hidden-post], aside, [role=dialog]"),
        "Lock it: it could harm a child",
      ),
    ).toHaveCount(0);
  for (const [story, flagged, hid] of [
    ["Held posts, no lock yet", up, hidden],
    ["Held posts, no lock yet, owner", upOwner, hiddenOwner],
  ] as const) {
    await open(page, story);
    await noLock();
    for (const [post, says] of [
      ["[data-flagged-post=flag]", flagged],
      ["[data-hidden-post=post]", hid],
    ] as const) {
      const all = page.locator(post).getByRole("button");
      await expect(all).toHaveCount(2);
      for (const one of await all.all()) await expect(one, story).toHaveAccessibleDescription(says);
    }
    // One they can't decide has no button to warn about.
    for (const where of ["[data-flagged-post=flag-own]", "[data-hidden-post=own]"])
      await expect(page.locator(where)).not.toContainText("harm a child");
  }
  // A picture keeps its lock.
  await expect(button(card(page, "photo"), "Lock it: it could harm a child")).toBeVisible();
  // Nobody can read a name or a line again once it is down, so it waits for the owner, who reports it first.
  const label = "Could it harm a child? Leave it as it is. Copy its address, then tell the owner now.",
    labelOwner = "Could it harm a child? Report it to the national tip line first. Then take it down.";
  // Nobody opens a link, so its address goes to the owner instead.
  const link = "If this link could harm a child, don't open it. Send its address to the owner, then keep it out.";
  const linkOwner =
    "If this link could harm a child, don't open it. Copy its address, keep it out, then report it to the national tip line.";
  for (const [story, says, hid, linked] of [
    ["Held names and lines, no lock yet", label, hidden, link],
    ["Held names and lines, no lock yet, owner", labelOwner, hiddenOwner, linkOwner],
  ] as const) {
    await open(page, story);
    await expect(page.getByRole("button", { name: "Lock it: it could harm a child" })).toHaveCount(0);
    for (const [name, line] of [
      ["name", says],
      ["line", says],
      ["name-hidden", hid],
      ["message", hid],
      ["link", linked],
    ] as const) {
      const all = page.locator(`[data-flagged-label=${name}]`).getByRole("button");
      await expect(all).toHaveCount(2);
      for (const one of await all.all()) await expect(one, story).toHaveAccessibleDescription(line);
    }
    // An address has no lock at all, and nobody decides about their own.
    for (const name of ["handle", "line-own"])
      await expect(page.locator(`[data-flagged-label=${name}]`)).not.toContainText("harm a child");
    await button(page.locator("[data-flagged-label=name]"), "Take it down").click();
    await expect(button(page.getByRole("dialog"), "Take it down"), story).toHaveAccessibleDescription(says);
    await expect(page.locator("[data-flagged-label=link]")).not.toContainText("Lock it instead");
  }
  for (const [story, says] of [
    ["PostCase no lock yet", up],
    ["PostCase no lock yet, owner", upOwner],
  ] as const) {
    await open(page, story);
    await noLock();
    for (const name of ["Take it down", "Leave it up"])
      await expect(button(page, name), story).toHaveAccessibleDescription(says);
  }
  // Its address is there to copy, as the owner opens it there once it is down.
  for (const [story, shown] of [
    ["PostCase no lock yet", 1],
    ["PostCase no lock yet, owner", 1],
    ["PostCase taken down, owner", 0],
  ] as const) {
    await open(page, story);
    await expect(
      page
        .locator("aside code, .side code")
        .filter({ hasText: /^\/staff\/reports\/post\/(review|answer|talk|reply)\/\S+$/ }),
      story,
    ).toHaveCount(shown);
  }
  for (const [story, says] of [
    ["Held take a post down, no lock yet", up],
    ["Held take a post down, no lock yet, owner", upOwner],
    ["PostCase take down, no lock yet", up],
  ] as const) {
    await open(page, story);
    await noLock();
    await expect(button(page.getByRole("dialog"), "Take it down"), story).toHaveAccessibleDescription(says);
  }
});

test("a post that staff took down is there for the owner to read and report, with nothing to decide", async ({
  page,
}) => {
  await open(page, "PostCase taken down, owner");
  await expect(page.getByText("The new level is way too hard.")).toBeVisible();
  for (const name of ["Take it down", "Leave it up", "Lock it: it could harm a child"])
    await expect(button(page, name)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Report it to the national tip line" })).toHaveAttribute(
    "href",
    "https://report.cybertip.org/",
  );
});

test("a post that staff took down is locked from its page, and nothing else is decided there", async ({ page }) => {
  const sent: unknown[] = [],
    side = page.locator("[data-staff-room=reports] aside"),
    lock = button(side, "Lock it: it could harm a child"),
    sure = page.getByRole("dialog", { name: "Could it harm a child?" });
  let status = 500;
  await page.route("**/api/staff/child-safety", route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ status });
  });
  for (const [story, says, next, done] of [
    [
      "PostCase taken down, with a lock",
      "If it could harm a child, lock it. Then the owner gets its words, even if its writer deletes it.",
      "The owner reports it.",
      "Locked. It's first in the owner's list. Tell them now.",
    ],
    [
      "PostCase taken down, with a lock, owner",
      "If it could harm a child, lock it. Then you have its words in Child safety, even if its writer deletes it.",
      "You report it from Child safety.",
      "Locked. It's in Child safety, ready to report.",
    ],
  ] as const) {
    status = 500;
    await open(page, story);
    await expect(side.getByRole("heading", { name: "Staff took it down" })).toBeVisible();
    await expect(side).toContainText(says);
    await expect(side.getByRole("button")).toHaveText(["Lock it: it could harm a child"]);
    await lock.click();
    // It is hidden already, so the card says only what the lock adds.
    await expect(sure).toContainText(
      "We keep its words for the owner of Ruken, even if its writer deletes it. We don't tell the writer.",
    );
    await expect(sure).toContainText(next);
    await expect(sure).not.toContainText("We hide it");
    await button(sure, "Yes, lock it").click();
    await expect(side.getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
    await expect(lock).toBeFocused();
    status = 204;
    await lock.click();
    await button(sure, "Yes, lock it").click();
    await expect(side.getByRole("status")).toHaveText(done);
    await expect(side.getByRole("status")).toBeFocused();
  }
  expect(sent).toEqual(Array(4).fill({ room: "reports", kind: "review", id: "sample", version: "sample" }));

  // Its writer deleted it, or somebody locked it, since it was opened. Its own page says which.
  status = 409;
  await open(page, "PostCase taken down, with a lock");
  await lock.click();
  await button(sure, "Yes, lock it").click();
  await expect(side.getByRole("status")).toHaveText("Something changed. Open it again to see the latest.");
  await expect(side.getByRole("status")).toBeFocused();
  await expect(side.getByRole("button")).toHaveText(["Open it again"]);
  for (const [story, says] of [
    ["PostCase taken down, own", "You reported this, or something under it, so someone else decides."],
    ["PostCase taken down, only stars", "It's only stars, so there's nothing to lock."],
  ] as const) {
    await open(page, story);
    await expect(side).toContainText(says);
    await expect(side.getByRole("button"), story).toHaveCount(0);
  }
});

test("the page of a post that is locked or deleted says so, and nothing of what it was", async ({ page }) => {
  for (const [story, title, says, leads] of [
    [
      "PostGone locked",
      "It's locked already",
      "The owner decides on it. Nobody else on staff can open it now.",
      "Reports",
    ],
    [
      "PostGone locked, owner",
      "It's locked already",
      "You decide on it in Child safety. Nobody else on staff can open it now.",
      "Child safety",
    ],
    [
      "PostGone deleted",
      "It's deleted",
      "If you read something that could harm a child, tell the owner now.",
      "Reports",
    ],
    [
      "PostGone deleted, owner",
      "It's deleted",
      "If you know that it could harm a child, report it to the national tip line now.",
      "Reports",
    ],
  ] as const) {
    await open(page, story);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: title }), story).toBeVisible();
    await expect(main).toContainText(says);
    await expect(main.getByRole("button"), story).toHaveText([leads]);
    await expect(main).not.toContainText("Pebble");
  }
});

test("a reported post opens with what our AI found after the report", async ({ page }) => {
  await open(page, "PostCase AI both times");
  await expect(page.locator("aside h2")).toHaveText([
    "What our AI found after the report",
    "What our AI found when it went up",
    "Your call",
  ]);
});

/** Holds each decision until it is given its answer. */
async function holdPresses(page: Page) {
  const waiting: ((status: number) => void)[] = [];
  await page.route("**/api/staff/held/*", async route => {
    const status = await new Promise<number>(done => waiting.push(done));
    await route.fulfill({ status });
  });
  return async (status: number, presses = 1) => {
    await expect.poll(() => waiting.length).toBe(presses);
    waiting.splice(0).forEach(answer => answer(status));
  };
}

test("a list that didn't load never turns into All done when a press lands", async ({ page }) => {
  const answer = await holdPresses(page);
  await page.route(/\/api\/staff\/held\?/, route => route.fulfill({ status: 500 }));
  await open(page, "Held picked");
  const room = page.locator('[data-staff-room="held"]');
  await button(card(page, "link"), "Pick").click();
  await openPictures(page);
  await button(page, "Let them all show").click();
  await button(page.getByRole("dialog"), "Let them all show").click();
  await expect(page.locator(".bar button", { hasText: "Saving…" })).toHaveCount(1);
  await page.getByRole("radio", { name: "Links" }).click();
  await expect(room).toHaveAttribute("data-state", "failed");
  await answer(204, 3);
  await expect(page.getByText("3 are showing. We told their owners.")).toBeVisible();
  await expect(room).toHaveAttribute("data-state", "failed");
  await expect(page.getByText("All done")).toHaveCount(0);
  await expect(button(page, "Try again")).toBeVisible();
});

for (const status of [204, 500])
  test(`a press answered ${status} leaves the focus where a person moved it`, async ({ page }) => {
    const answer = await holdPresses(page);
    await open(page, "Held kept");
    const link = card(page, "link"),
      elsewhere = card(page, "banner").locator(".look");
    await button(link, "Let it show").click();
    await expect(link).toHaveAttribute("data-state", "busy");
    await elsewhere.focus();
    await answer(status);
    await expect(status === 204 ? link : link.getByRole("alert")).toHaveCount(status === 204 ? 0 : 1);
    await expect(page.locator('[data-held][data-state="rest"]')).toHaveCount(status === 204 ? 3 : 4);
    await expect(elsewhere).toBeFocused();

    // Left on the card that was sent, it goes on from there.
    const photo = card(page, "photo");
    await photo.locator("[data-blur=on]").click();
    await button(photo, "Let it show").click();
    await expect(photo).toHaveAttribute("data-state", "busy");
    await photo.getByRole("link").focus();
    await answer(status);
    if (status === 500) await expect(button(photo, "Let it show")).toBeFocused();
    else await expect(card(page, "long").locator("button, a").first()).toBeFocused();
  });

for (const [width, height] of [
  [360, 640],
  [820, 1180],
  [844, 390],
  [1440, 900],
] as const)
  test(`an opened picture is all there, whatever its shape, at ${width}x${height}`, async ({ page }) => {
    // This one is square, and its frame is wide: what is cut off could be the reason to keep it out.
    await open(page, "Held ready", { width, height });
    await openPictures(page);
    const frame = card(page, "photo").locator(".shot"),
      [all, seen] = [(await frame.locator("img").boundingBox())!, (await frame.boundingBox())!];
    expect(all.height).toBeLessThanOrEqual(seen.height + 1);
    expect(all.y).toBeGreaterThanOrEqual(seen.y - 1);
    expect(await frame.locator("img").evaluate(image => getComputedStyle(image).objectFit)).toBe("contain");
  });

for (const status of [204, 500])
  test(`a press answered ${status} that left the focus on the list goes back to the cards`, async ({ page }) => {
    // WebKit gives a clicked button no focus: it goes to the list the button is in.
    const answer = await holdPresses(page);
    await open(page, "Held kept");
    const link = card(page, "link"),
      list = page.locator('.list[tabindex="-1"]');
    const next = await link.evaluate(
      el => el.nextElementSibling?.getAttribute("data-held") ?? el.previousElementSibling!.getAttribute("data-held"),
    );
    await button(link, "Let it show").click();
    await expect(link).toHaveAttribute("data-state", "busy");
    await list.focus();
    await expect(list).toBeFocused();
    await answer(status);
    await expect(
      status === 500 ? button(link, "Let it show") : card(page, next!).locator("button, a").first(),
    ).toBeFocused();
  });

/** Marks the buttons of the cards that can be pressed, and gives their marks in order. */
const mark = (page: Page) =>
  page.locator("[data-held] button:enabled").evaluateAll(all =>
    all.map((el, i) => {
      el.setAttribute("data-n", String(i));
      return String(i);
    }),
  );
const marked = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute("data-n") ?? null);

test("the gamepad skips no button under a message, all the way down a phone", async ({ page }) => {
  await plugInPad(page);
  await open(page, "Held kept");
  const wanted = await mark(page);
  await page.locator('[data-n="0"]').focus();
  const seen = ["0"];
  for (let i = 0; i < 40 && seen.at(-1) !== wanted.at(-1); i++) {
    await pressPad(page, PAD.down);
    const at = await marked(page);
    if (at !== null) seen.push(at);
  }
  expect(seen).toEqual(wanted);
});

for (const [height, from] of [
  [900, 0],
  [760, 120],
  [760, 200],
] as const)
  test(`the gamepad skips no button under a message on a computer, ${height} high and scrolled ${from}`, async ({
    page,
  }) => {
    await plugInPad(page);
    await open(page, "Held kept", { width: 1440, height });
    await openPictures(page);
    // One row of cards, so the page ends where the message is.
    await card(page, "long").evaluate((el: HTMLElement) => {
      el.style.display = "none";
    });
    for (const id of ["banner", "photo", "link"]) {
      await page.evaluate(top => scrollTo(0, top), from);
      await card(page, id)
        .locator("button, a")
        .first()
        .evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
      const seen: string[] = [];
      for (let i = 0; i < 6 && seen.at(-1) !== "Keep it out"; i++) {
        await pressPad(page, PAD.down);
        seen.push(
          await card(page, id).evaluate(el =>
            el.contains(document.activeElement) ? document.activeElement!.textContent!.trim() : "outside",
          ),
        );
      }
      expect(seen.slice(id === "link" ? -2 : -3), id).toEqual([
        ...(id === "link" ? [] : ["Lock it: it could harm a child"]),
        "Let it show",
        "Keep it out",
      ]);
    }
  });

for (const size of [
  { width: 844, height: 320 },
  { width: 667, height: 330 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  PHONE,
])
  for (const [name, pad] of ["Held keep out", "Held keep out owner", "Held keep many out"].flatMap(
    one =>
      [
        [one, false],
        [one, true],
      ] as const,
  ))
    test(`${name} opens with a whole reason, the warning and the button in view at ${size.width}x${size.height}${pad ? " with a gamepad" : ""}`, async ({
      page,
    }) => {
      await open(page, name, size);
      const why = page.getByRole("dialog");
      if (pad) {
        await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
        await expect(why.locator(".hints")).toBeInViewport({ ratio: 1 });
      }
      const whole = await why.getByRole("radio").evaluateAll(all => {
        const body = all[0]!.closest(".body")!,
          view = body.getBoundingClientRect();
        // The foot of the list fades out, so a reason counts only above that.
        const foot = view.bottom - parseFloat(getComputedStyle(body).paddingBottom);
        return all.filter(el => {
          const box = el.getBoundingClientRect();
          return box.top >= view.top && box.bottom <= foot;
        }).length;
      });
      expect(whole).toBeGreaterThan(0);
      await expect(why.getByText(/^This deletes .* could harm a child/)).toBeInViewport({ ratio: 1 });
      await expect(why.locator(".actions button").first()).toBeInViewport({ ratio: 1 });
      const spills = await why.evaluate(
        el => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
      );
      expect(spills).toBe(false);
      const [box, column, close] = [
        await why.boundingBox(),
        await why.locator(".actions").boundingBox(),
        await button(why, "Close").boundingBox(),
      ];
      expect(column!.y, "clear of Close").toBeGreaterThanOrEqual(close!.y + close!.height);
      expect(column!.y + column!.height, "inside the card").toBeLessThanOrEqual(box!.y + box!.height);
    });

for (const size of [{ width: 844, height: 320 }, { width: 667, height: 330 }, { width: 844, height: 390 }, PHONE])
  for (const by of ["pad", "keys"])
    test(`the ${by} goes down every reason in sight at ${size.width}x${size.height}`, async ({ page }) => {
      await plugInPad(page);
      await open(page, "Held keep many out", size);
      const why = page.getByRole("dialog"),
        reasons = why.getByRole("radio"),
        last = (await reasons.count()) - 1;
      await reasons.first().focus();
      for (let i = 0; i <= last; i++) {
        if (i && by === "pad") await pressPad(page, PAD.down);
        else if (i) await page.keyboard.press("ArrowDown");
        await expect(reasons.nth(i)).toBeFocused();
        await expect(reasons.nth(i)).toBeInViewport({ ratio: 1 });
      }
      await pressPad(page, PAD.a);
      await expect(reasons.nth(last)).toBeChecked();
    });

for (const size of [{ width: 844, height: 320 }, { width: 667, height: 330 }, { width: 844, height: 390 }, PHONE])
  test(`the pad goes from a picked reason to the button and back at ${size.width}x${size.height}`, async ({ page }) => {
    await plugInPad(page);
    await open(page, "Held keep many out", size);
    const why = page.getByRole("dialog"),
      reasons = why.getByRole("radio"),
      go = button(why, "Keep them all out");
    const beside = size !== PHONE,
      last = (await reasons.count()) - 1;
    // Upright the button is under the list, so only the last reason leads to it.
    for (let i = beside ? 0 : last; i <= last; i++) {
      await reasons.nth(i).focus();
      await pressPad(page, PAD.a);
      await expect(reasons.nth(i)).toBeChecked();
      await pressPad(page, beside ? PAD.right : PAD.down);
      await expect(go).toBeFocused();
      await expect(reasons.nth(i)).toBeChecked();
      const inList = () => reasons.evaluateAll(all => all.some(one => one === document.activeElement));
      await pressPad(page, beside ? PAD.left : PAD.up);
      // On a taller sideways screen the card's top row takes "left" first, and the list is under it.
      if (!(await inList())) await pressPad(page, PAD.down);
      expect(await inList()).toBe(true);
    }
  });

test("every card that can be decided says what to do about something that could harm a child", async ({ page }) => {
  for (const [name, says] of [
    ["Held ready", "Send its address to the owner"],
    ["Held keep out owner", "report it to the national tip line"],
  ] as const) {
    await open(page, name);
    for (const id of ["photo", "banner"])
      await expect(card(page, id)).toContainText(
        'Keep it out deletes it. If it could harm a child, press "Lock it: it could harm a child" instead.',
      );
    await expect(card(page, "link")).toContainText("If this link could harm a child, don't open it.");
    await expect(card(page, "link")).toContainText(says);
  }
  // A link has no file to lock.
  await expect(page.locator("[data-held]").getByText("Lock it: it could harm a child", { exact: true })).toHaveCount(2);
  await expect(card(page, "link").getByText("Lock it: it could harm a child", { exact: true })).toHaveCount(0);
  await open(page, "Held your own");
  await expect(card(page, "photo")).not.toContainText("harm a child");
});

test("locking asks once, tells nobody else, and a press that fails goes back to its button", async ({ page }) => {
  let status = 500,
    sent: unknown;
  await page.route("**/api/staff/held/*", route => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status });
  });
  await open(page, "Held ready");
  const lock = button(card(page, "photo"), "Lock it: it could harm a child"),
    sure = page.getByRole("dialog", { name: "Could it harm a child?" });
  await lock.click();
  await expect(sure).toContainText("It isn't deleted, and we don't tell the account.");
  await expect(sure.getByRole("radio")).toHaveCount(0);
  await button(sure, "Close").click();
  await expect(lock).toBeFocused();
  expect(sent).toBeUndefined();
  await lock.click();
  await button(sure, "Yes, lock it").click();
  await expect(card(page, "photo").getByRole("alert")).toBeVisible();
  await expect(lock).toBeFocused();
  expect(sent).toEqual({ do: "lock" });
  status = 204;
  await lock.click();
  await button(sure, "Yes, lock it").click();
  await expect(card(page, "photo")).toHaveCount(0);
  await expect(page.getByText("Locked. It's first in the owner's list. Tell them now.", { exact: true })).toBeVisible();
});

test("nobody can say a picture is fine before they have opened it, and it can be locked or kept out at once", async ({
  page,
}) => {
  await open(page, "Held ready");
  const photo = card(page, "photo"),
    show = button(photo, "Let it show"),
    look = photo.locator(".look");
  await expect(show).toBeDisabled();
  for (const name of ["Lock it: it could harm a child", "Keep it out"]) await expect(button(photo, name)).toBeEnabled();
  // A link has no picture to open.
  await expect(button(card(page, "link"), "Let it show")).toBeEnabled();
  // The row of buttons under the list keeps to the same rule.
  await button(photo, "Pick").click();
  await expect(button(page, "Let them all show")).toBeDisabled();
  await expect(button(page, "Keep them all out")).toBeEnabled();
  await look.click();
  await expect(show).toBeEnabled();
  await expect(button(page, "Let them all show")).toBeEnabled();
  await look.click();
  await expect(look).toHaveAttribute("data-blur", "on");
  await expect(show).toBeEnabled();
  await expect(button(card(page, "banner"), "Let it show")).toBeDisabled();
});

for (const [layout, { viewport }] of Object.entries(LAYOUTS))
  test(`the lock is a red outlined button right under the warning that names it on a ${layout}`, async ({ page }) => {
    await open(page, "Held ready", viewport);
    const photo = card(page, "photo"),
      warning = photo.locator(".stop"),
      lock = button(photo, "Lock it: it could harm a child");
    const [above, box, pick, tile] = await Promise.all(
      [warning, lock, button(photo, "Pick"), photo.locator(".tile")].map(async one => (await one.boundingBox())!),
    );
    expect(box!.y - (above!.y + above!.height)).toBeGreaterThanOrEqual(0);
    expect(box!.y - (above!.y + above!.height)).toBeLessThan(24);
    expect(await lock.evaluate(el => getComputedStyle(el).boxShadow)).toMatch(/inset/);
    // The tick box is in the card's top right corner, on none of its title.
    expect(tile!.x + tile!.width - (pick!.x + pick!.width)).toBeLessThan(16);
    expect(pick!.y - tile!.y).toBeLessThan(16);
    const title = await photo.locator("h2").evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const { right } = range.getBoundingClientRect();
      return right;
    });
    expect(title).toBeLessThanOrEqual(pick!.x + 1);
  });

test("a picture that didn't load offers another try, and never to show it", async ({ page }) => {
  await open(page, "Held picture failed");
  const photo = card(page, "photo"),
    look = photo.locator(".look");
  await expect(button(photo, "Let it show")).toBeDisabled();
  await expect(look).toContainText("This didn't load");
  await expect(look).toContainText("Try again");
  await expect(look).not.toContainText("Show the picture");
  // Another try that fails says so again, and the focus stays.
  await look.focus();
  await page.keyboard.press("Enter");
  await expect(look).toContainText("Try again");
  await expect(look).toBeFocused();
});

test("a refused banner is called a banner, on a quiet button with a picture", async ({ page }) => {
  await open(page, "own pictures refused", PHONE, "Profiles/MakerPage");
  const refused = page.locator('[data-check="refused"]');
  await expect(refused.first()).toContainText("We couldn't use your new picture");
  await expect(refused.last()).toContainText("We couldn't use your new banner");
  const another = refused.last().getByRole("link", { name: "Pick another banner" });
  await expect(another.locator("svg")).toHaveCount(1);
});

test("the warning on a card is easy to read", async ({ page }) => {
  await open(page, "Held ready");
  const { ink, tile } = await page
    .locator("[data-held] .stop")
    .first()
    .evaluate(el => {
      const hex = (rgb: string) =>
        "#" +
        rgb
          .match(/\d+/g)!
          .slice(0, 3)
          .map(n => Number(n).toString(16).padStart(2, "0"))
          .join("");
      return {
        ink: hex(getComputedStyle(el).color),
        tile: hex(getComputedStyle(el.closest(".tile")!).backgroundColor),
      };
    });
  expect(tile).toBe("#004f46");
  expect(contrast(ink, tile)).toBeGreaterThanOrEqual(MIN_CONTRAST);
});
