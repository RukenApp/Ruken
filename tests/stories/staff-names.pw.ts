// What each staff page is called, how many things wait in each room, and the order of a game to check. All are drawn, so they are looked at here at every layout.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const SIZES = [
  ...Object.entries(LAYOUTS).map(([name, { viewport }]) => [name, viewport] as const),
  ["small phone", { width: 360, height: 640 }] as const,
];
async function open(page: Page, name: string, size: { width: number; height: number }) {
  const story = Object.values(entries).find(
    entry => entry.type === "story" && entry.title === "Staff" && entry.name === name,
  );
  if (!story) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
/** The one heading of the page, how big it is beside the size a room's name has, and whether any of it is cut off. */
const heading = (page: Page) =>
  page.locator("main h1").evaluateAll(all =>
    all.map(one => {
      const probe = one.parentElement!.appendChild(document.createElement("i"));
      probe.style.fontSize = "var(--title-room)";
      const [size, room] = [one, probe].map(node => parseFloat(getComputedStyle(node).fontSize)),
        box = one.getBoundingClientRect();
      probe.remove();
      return {
        says: one.textContent!.trim(),
        roomSize: Math.abs(size! - room!) < 0.1,
        whole:
          one.scrollWidth <= one.clientWidth &&
          box.left >= 0 &&
          box.right <= innerWidth &&
          getComputedStyle(one).textOverflow === "clip",
      };
    }),
  );

const ROOMS = [
  ["ToCheck ready", "To check"],
  ["RukenMoney last month", "Money"],
  ["Held posts", "Held"],
  ["Team ready", "Staff"],
  ["Record ready", "Record"],
] as const;
const PAGES = [
  ["CashOut ready", "Cash out Ruken's share", "Money"],
  ["MonthClose agrees", "Close November 2026", "Money"],
  ["Disputes", "Refunds and disputes", "Money"],
  ["Payday ready", "Payday, December 15, 2026", "Money"],
  ["DisputeCase to answer", "tomtom · $4.99 · Swamp Pass", "Refunds and disputes"],
  ["HeldPlays a game", "Plays behind Cloud Jump's share", "Held payouts"],
  ["HeldPlays pick a game", "Pick a studio, a month and a game", "Held payouts"],
  ["HeldPlays no month is final", "Pick a studio, a month and a game", "Held payouts"],
  ["HeldPlays creator pay", "Creator pay from Pixel Fern", "Held payouts"],
] as const;

for (const [layout, size] of SIZES) {
  test(`a room has its name in large letters over what is in it on a ${layout}`, async ({ page }) => {
    for (const [story, says] of ROOMS) {
      await open(page, story, size);
      expect(await heading(page), story).toEqual([{ says, roomSize: true, whole: true }]);
      await expect(page.locator("main h1")).toBeInViewport({ ratio: 1 });
    }
  });

  test(`a page inside Money says its whole name, and the top row what is above it, on a ${layout}`, async ({
    page,
  }) => {
    for (const [story, says, above] of PAGES) {
      await open(page, story, size);
      expect(
        (await heading(page)).map(one => ({ ...one, says: one.says.replace(/\s+/g, " ") })),
        story,
      ).toEqual([{ says, roomSize: true, whole: true }]);
      await expect(page.locator("header.top .title"), story).toHaveText(above);
    }
  });

  test(`a game to check starts with its picture and playing it, then the call, then what players see, on a ${layout}`, async ({
    page,
  }) => {
    await open(page, "CaseScreen ready", size);
    const places = [
      page.locator("main h1"),
      page.locator("[data-first]"),
      page.getByRole("button", { name: "Play it yourself" }),
      page.getByRole("button", { name: "Let it in" }),
      page.getByRole("heading", { name: "What players see" }),
    ];
    for (const place of places) await expect(place).toHaveCount(1);
    // In the order a keyboard and a screen reader go through them.
    const order = await Promise.all(
      places.map(place => place.evaluate(node => [...document.querySelectorAll("*")].indexOf(node))),
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    const [name, picture, play, call, sees] = await Promise.all(
      places.map(async place => (await place.boundingBox())!),
    );
    expect(picture!.y).toBeGreaterThanOrEqual(name!.y + name!.height);
    expect(play!.y).toBeGreaterThanOrEqual(picture!.y + picture!.height);
    // The call stands beside them on a wide screen, and under them on a phone.
    if (size.width < 1000) expect(call!.y).toBeGreaterThanOrEqual(play!.y + play!.height);
    else expect(call!.x).toBeGreaterThanOrEqual(play!.x + play!.width);
    expect(sees!.y).toBeGreaterThan(play!.y + play!.height);
  });

  test(`the room list says how many things wait in each room on a ${layout}`, async ({ page }) => {
    await open(page, size.width >= 1000 ? "StaffShell what waits" : "StaffShell open what waits", size);
    const rooms = page.getByRole("navigation", { name: "Rooms" });
    for (const [room, n, shown] of [
      ["To check", 17, "17"],
      ["Reports", 4, "4"],
      ["Held", 120, "99+"],
      ["Staff", 1, "1"],
    ] as const) {
      const link = rooms.getByRole("link", { name: `${room}, ${n} waiting`, exact: true });
      await link.scrollIntoViewIfNeeded();
      await expect(link).toContainText(shown);
    }
    // A room with nothing in it says only its name.
    await expect(rooms.getByRole("link", { name: "Safety", exact: true })).not.toContainText(/\d/, {
      useInnerText: true,
    });
  });
}

test("the room list counts again once after presses that changed what waits, and keeps its numbers when it can't", async ({
  page,
}) => {
  const answers = [
    { status: 200, json: { games: 16 } },
    { status: 503, json: {} },
  ];
  let asked = 0;
  await page.route("**/api/staff/rooms", route => route.fulfill(answers[asked++]!));
  await open(page, "StaffShell what waits", { width: 1440, height: 900 });
  const rooms = page.getByRole("navigation", { name: "Rooms" }),
    press = (times: number) =>
      page.evaluate(n => {
        for (let i = 0; i < n; i++) window.dispatchEvent(new Event("ruken:staff-pressed"));
      }, times);
  await press(3);
  await expect(rooms.getByRole("link", { name: "To check, 16 waiting", exact: true })).toBeVisible();
  await expect(rooms.getByRole("link", { name: "Reports", exact: true })).toBeVisible();
  expect(asked).toBe(1);
  await Promise.all([page.waitForResponse("**/api/staff/rooms"), press(1)]);
  await expect(rooms.getByRole("link", { name: "To check, 16 waiting", exact: true })).toBeVisible();
  expect(asked).toBe(2);
});

test("a call on a game makes the room list count again", async ({ page }) => {
  let asked = 0;
  await page.route("**/api/staff/rooms", route => {
    asked++;
    return route.fulfill({ json: { games: 3 } });
  });
  await page.route("**/api/staff/games/**", route => route.fulfill({ json: {} }));
  await open(page, "StaffShell case", { width: 1440, height: 900 });
  await page.getByRole("button", { name: "Let it in" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Let it in" }).click();
  await expect(
    page.getByRole("navigation", { name: "Rooms" }).getByRole("link", { name: "To check, 3 waiting", exact: true }),
  ).toBeVisible();
  expect(asked).toBe(1);
});

test("child safety keeps the number its page came with when it can't be counted, and loses it once nothing waits", async ({
  page,
}) => {
  const answers = [{ games: 2 }, { child_safety: 0 }];
  let asked = 0;
  await page.route("**/api/staff/rooms", route => route.fulfill({ json: answers[asked++]! }));
  await open(page, "ChildSafety to report", { width: 1440, height: 900 });
  const room = page.getByRole("navigation", { name: "Rooms" }).getByRole("link", { name: /^Child safety/ }),
    press = () =>
      Promise.all([
        page.waitForResponse("**/api/staff/rooms"),
        page.evaluate(() => {
          window.dispatchEvent(new Event("ruken:staff-pressed"));
        }),
      ]);
  await press();
  await expect(page.getByRole("link", { name: "To check, 2 waiting", exact: true })).toBeVisible();
  await expect(room).toHaveAccessibleName(/2 waiting/);
  await press();
  await expect(room).toHaveAccessibleName("Child safety");
});
