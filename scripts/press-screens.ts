// Takes the Press kit's pictures again, on ruken.io as a visitor sees it:
//   node scripts/press-screens.ts [--only feed-phone]
// Each comes out twice: a sharp one to keep in static/press, and a small one the pages show. Then it writes the day in
// src/features/pages/company/screens.ts. With --only the day stays as it was, for a picture taken again on the same day. Look at every picture before it goes in: they must show what is true on that day.
// It only reads: anything a page would send is stopped, so nobody is counted who wasn't there.
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { devices, fileOf, screens, type Device, type Pictured } from "../src/features/pages/company/screens.ts";
import { words } from "../src/lib/words/en.ts";

const SITE = "https://ruken.io",
  LIST = "src/features/pages/company/screens.ts",
  /** What one picture on a public page may weigh (tests/features/pages/links.test.ts). */
  MOST_BYTES = 120_000,
  /** The moment of Floor Fifty's clip to stop at, in seconds: racers in the air, on both shapes. */
  MOMENT = 6.5,
  /** How long a page has to start its clip, in milliseconds. */
  CLIP_STARTS_IN = 20_000;

const pages: Readonly<Record<Pictured, string>> = {
  home: "/",
  feed: "/feed",
  game: "/g/floor-fifty",
  maker: "/@snekprty",
};

const { only } = parseArgs({ options: { only: { type: "string" } } }).values;
const wanted = screens.filter(name => !only || name === only);
if (!wanted.length) throw new Error(`No picture is called ${only}. There are ${screens.join(", ")}.`);

/** Every file, kept until all of them are there, so a run that fails halfway changes nothing. */
const taken = new Map<string, Buffer>();
const smallPath = (name: string) =>
  `src/features/pages/${name.startsWith("feed-") ? "makerpages/art" : "company/art/screens"}/${name}.jpg`;
function keep(path: string, bytes: Buffer) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  console.log(`${path}: ${Math.round(bytes.length / 1000)} KB`);
}

/** Takes every clip on the page to one moment and all but stops it, so a picture taken again shows the same thing. A paused one has a Play
 * button over it. */
const holdClips = (page: Page) =>
  page.evaluate(
    async ([at, most]) => {
      // A page starts its clip from the beginning in its own time, so wait until one runs. The feed has the next one ready, held still.
      const running = () =>
        [...document.querySelectorAll("video")].filter(
          clip => clip.getClientRects().length > 0 && !clip.paused && clip.currentTime > 0,
        );
      for (const end = performance.now() + most; !running().length; await new Promise(done => setTimeout(done, 100)))
        if (performance.now() > end) throw new Error("No clip started on " + location.pathname);
      await Promise.all(
        running().map(async clip => {
          clip.playbackRate = 0.0625;
          const there = new Promise(done => clip.addEventListener("seeked", done, { once: true }));
          clip.currentTime = at;
          await there;
        }),
      );
    },
    [MOMENT, CLIP_STARTS_IN] as const,
  );

/** The same picture at the size the page shows it, as light as it has to be. */
async function shrink(page: Page, picture: Buffer, { width, height }: { width: number; height: number }) {
  const small = await page.evaluate(
    async ([data, width, height, most]) => {
      const image = await createImageBitmap(await (await fetch(data)).blob(), {
        resizeWidth: width,
        resizeHeight: height,
        resizeQuality: "high",
      });
      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      canvas.getContext("2d")!.drawImage(image, 0, 0);
      for (let quality = 0.86; quality > 0.4; quality -= 0.04) {
        const said = canvas.toDataURL("image/jpeg", quality).split(",")[1]!;
        if (said.length * 0.75 <= most) return said;
      }
      return null;
    },
    [`data:image/jpeg;base64,${picture.toString("base64")}`, width, height, MOST_BYTES] as const,
  );
  if (!small) throw new Error("A small picture is too heavy at any quality worth showing.");
  return Buffer.from(small, "base64");
}

const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : { channel: "chromium" },
);
try {
  // The pages' own rules on what may load would stop the shrinking, so it has a page to itself.
  const bench = await browser.newPage();
  const take = async (device: Device) => {
    const { screen, sharp, small } = devices[device];
    const phone = device === "phone";
    const context = await browser.newContext({
      viewport: screen,
      deviceScaleFactor: sharp,
      isMobile: phone,
      hasTouch: phone,
      locale: "en-US",
      timezoneId: "America/Chicago",
      colorScheme: "dark",
    });
    await context.route("**/*", route =>
      route.request().method() === "GET" ? route.fallback() : route.abort("blockedbyclient"),
    );
    const page = await context.newPage();
    let asked = false;
    for (const name of wanted.filter(name => name.endsWith(device))) {
      const address = pages[name.split("-")[0] as Pictured];
      const answer = await page.goto(SITE + address, { waitUntil: "load" });
      if (!answer?.ok() || new URL(page.url()).pathname !== address)
        throw new Error(`${address} answered ${answer?.status()} at ${page.url()}`);
      const cookies = page.getByRole("button", { name: words.cookies.no, exact: true });
      // The answer is kept in the browser, for the pages after it.
      if (!asked) {
        await cookies.click();
        await cookies.waitFor({ state: "hidden" });
        asked = true;
      }
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      // A maker's page has only pictures.
      if (address !== pages.maker) await holdClips(page);
      await page.waitForTimeout(1500);
      const picture = await page.screenshot({ type: "jpeg", quality: 90 });
      taken.set(`static/press/${fileOf(name)}`, picture);
      taken.set(smallPath(name), await shrink(bench, picture, small));
    }
    await context.close();
  };
  await Promise.all((Object.keys(devices) as Device[]).map(take));
} finally {
  await browser.close();
}
for (const [path, bytes] of taken) keep(path, bytes);
if (!only) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format();
  writeFileSync(LIST, readFileSync(LIST, "utf8").replace(/(TAKEN = ")[^"]*/, `$1${day}`));
}
