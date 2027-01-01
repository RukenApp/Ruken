import { expect, it } from "bun:test";
import { newsMail, playerMail, readPick, readPlayerPick, stopOf } from "../../../src/features/notices/service.ts";
import {
  FOLLOW_EMAILS_SINCE,
  followEmailsOpen,
  NOTICES_SINCE,
  noticesOpen,
  PLAYER_EMAILS_SINCE,
  playerEmailsOpen,
} from "../../../src/features/notices/gate.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { stopEmailsKey } from "../../../src/lib/server/keys.ts";
import { stopLinks, stopToken } from "../../../src/features/notices/stop.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words } from "../../../src/lib/words/notices/en.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { load as page } from "../../../src/routes/studio/notices/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const translator = { name: "off" },
  production = { auth: { production: true }, translator },
  preview = { auth: { production: false }, translator };
/** Changing a letter of these, or what is kept, needs the owner's yes. */
const KEEP =
  "If you make games, we email you when something happens with them or your studio, like a question, a review, a sale, someone joining your team or news from Ruken. You pick what we send in your Studio. We keep what you picked and when, and when we last sent you news. We delete all of it with your account.";
const RESEND =
  "Resend sends our emails: codes, notes about your account, answers when you write to us, and news about games you make or your studio.";
/** The same for these, which the owner said yes to on 2026-12-29, and on 2026-12-31 without the teen's ask and with the makers they follow. */
const PLAYERS_KEEP =
  "If you're 18 or older and have an email on your account, we email you when you get into a playtest, a game on your wishlist comes out or a maker you follow puts up a new game. You can turn each off in Settings. We keep what you picked and when, and when we last sent you this news. We delete all of it with your account.";
const PLAYERS_RESEND =
  "Resend sends our emails: codes, notes about your account, answers when you write to us, news about your playtests, wishlist and makers you follow, and news about games you make or your studio.";

it("is shut in production until the owner's date, and open in a preview", () => {
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    noticesOpen(production, null, first),
    noticesOpen(production, since, last),
    noticesOpen(production, since, first),
    noticesOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
});

it("says on Privacy what makers are emailed, wherever they are, and has a day only once the owner read it", async () => {
  const says = (notices: boolean) =>
    privacyParts(pickLegalWords("en"), { notices }).flatMap(({ bullets = [] }) => bullets);
  expect(says(true).filter(line => !says(false).includes(line))).toEqual([KEEP, RESEND]);
  expect(says(false).filter(line => !says(true).includes(line))).toEqual([
    "Resend sends our emails: codes, notes about your account, and answers when you write to us.",
  ]);
  const open = async (root: object) => ((await load({ locals: { root } } as never)) as { notices: boolean }).notices;
  expect([await open(production), await open(preview)]).toEqual([noticesOpen(production), true]);
  if (NOTICES_SINCE === null) return;
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= NOTICES_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-28T19:27:29Z").toBe(true);
});

it("says on Privacy what players are emailed, in the owner's words, and not before the owner read them", async () => {
  const says = (playerEmails: boolean) =>
    privacyParts(pickLegalWords("en"), { notices: true, playerEmails }).flatMap(({ bullets = [] }) => bullets);
  expect(says(true).filter(line => !says(false).includes(line))).toEqual([PLAYERS_KEEP, PLAYERS_RESEND]);
  expect(says(false).filter(line => !says(true).includes(line))).toEqual([RESEND]);
  const open = async (root: object) =>
    ((await load({ locals: { root } } as never)) as { playerEmails: boolean }).playerEmails;
  expect([await open(production), await open(preview)]).toEqual([playerEmailsOpen(production), true]);
  expect(playerEmailsOpen(production, null)).toBe(false);
  if (PLAYER_EMAILS_SINCE === null) return;
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= PLAYER_EMAILS_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-29T16:22:19Z").toBe(true);
});

it("keeps emails about followed makers off ruken.io until Privacy says so", () => {
  expect([followEmailsOpen(production, null), followEmailsOpen(preview, null)]).toEqual([false, true]);
  if (FOLLOW_EMAILS_SINCE === null) return;
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= FOLLOW_EMAILS_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-31T18:11:48Z").toBe(true);
});

it("has no page in production before that, and sends someone under 18 back to the Studio", async () => {
  const open = (root: object, ageBand: string) =>
    (async () =>
      page({
        locals: { root, viewer: { userId: "one", ageBand } },
        request: new Request("https://ruken.io/studio/notices"),
        setHeaders() {},
      } as never))();
  if (!noticesOpen(production)) await expect(open(production, "adult")).rejects.toMatchObject({ status: 404 });
  await expect(open(preview, "teen")).rejects.toMatchObject({ status: 303, location: "/studio" });
});

it("writes in the language the maker picked", async () => {
  spoken.push("zz");
  addWords({ "./notices/zz.ts": { ...words, locale: "zz", mail: { ...words.mail, subject: "zz news" } } });
  try {
    const mail = (language: string | null) =>
      newsMail(
        "https://ruken.io",
        {
          email: "mia@example.com",
          language,
          news: [{ maker: null, name: "Moss Runner", slug: "moss-runner", kind: "help", n: 1 }],
        },
        "token",
      );
    expect([(await mail("zz")).subject, (await mail(null)).subject, (await mail("qq")).subject]).toEqual([
      "zz news",
      words.mail.subject,
      words.mail.subject,
    ]);
  } finally {
    spoken.splice(1);
  }
});

it("takes one kind, on or off, and nothing else", () => {
  expect(readPick({ kind: "talks", on: true })).toEqual({ kind: "talks", on: true });
  for (const bad of [
    {},
    { kind: "talks" },
    { kind: "likes", on: true },
    { kind: "talks", on: "yes" },
    { kind: "talks", on: true, zone: "UTC" },
  ])
    expect(readPick(bad), JSON.stringify(bad)).toBeNull();
});

it("writes how much is new, each with where to look, and how to stop it", async () => {
  const game = { maker: null, name: "Moss Runner", slug: "moss-runner" },
    studio = { maker: "fern", name: "Pixel Fern", slug: null };
  const { to, subject, text, look } = await newsMail(
    "https://ruken.io",
    {
      email: "mia@example.com",
      language: null,
      news: [
        { ...game, kind: "help", n: 1 },
        { ...studio, kind: "reports", n: 2 },
        { ...game, kind: "checks", n: 1 },
        { ...studio, kind: "checks", n: 1 },
        { ...game, maker: "fern", kind: "oks", n: 1 },
        { ...game, kind: "reviews", n: 3 },
        { ...game, kind: "sales", n: 1 },
        { ...studio, kind: "team", n: 1 },
        { ...game, kind: "talks", n: 1 },
      ],
    },
    "token",
  );
  expect([to, subject]).toEqual(["mia@example.com", "News from your Ruken Studio"]);
  expect(text.split("\n\n")).toEqual([
    "Here's what's new.",
    "A player needs help with Moss Runner.\nhttps://ruken.io/make/inbox?as=me",
    "There are 2 answers from Ruken about reports.\nhttps://ruken.io/make/inbox?as=fern",
    "There's news from Ruken about Moss Runner.\nhttps://ruken.io/make/moss-runner",
    "There's news from Ruken about Pixel Fern.\nhttps://ruken.io/make/inbox?as=fern",
    "Someone changed Moss Runner, and it needs your yes.\nhttps://ruken.io/make?as=fern",
    "Moss Runner has 3 new reviews.\nhttps://ruken.io/make/moss-runner/reviews",
    "You sold 1 extra in Moss Runner.\nhttps://ruken.io/make/moss-runner/store",
    "1 person joined Pixel Fern.\nhttps://ruken.io/studio/team/fern",
    "Moss Runner has 1 new talk.\nhttps://ruken.io/make/moss-runner/talks",
    "To pick what we email you:\nhttps://ruken.io/studio/notices",
    "Stop these emails\nhttps://ruken.io/stop-emails/token",
  ]);
  // The drawn mail tells the same things and leads to the same places.
  expect(look!.things!.map(({ line, button }) => `${line}\n${button.href}`)).toEqual(text.split("\n\n").slice(1, -2));
  expect(look!.change).toEqual({ label: "Pick what we email you", href: "https://ruken.io/studio/notices" });
});

it("tells a player one thing in the subject, or several under one subject, each with its game's page", async () => {
  const one = { kind: "playtest", game: "Floor Fifty", slug: "floor-fifty" } as const,
    other = { kind: "wishlist", game: "Moss Runner", slug: "moss-runner" } as const;
  const mail = (...news: Parameters<typeof playerMail>[1]["news"]) =>
    playerMail("https://ruken.io", { email: "mia@example.com", language: null, news }, "token");
  const stop = { label: "Stop these emails", href: "https://ruken.io/stop-emails/token" };
  const change = { label: "Pick what we email you", href: "https://ruken.io/settings/emails" };
  expect(await mail(one)).toEqual({
    to: "mia@example.com",
    subject: "You're in the Floor Fifty playtest",
    text: "You're in the Floor Fifty playtest\nhttps://ruken.io/g/floor-fifty\n\nTo pick what we email you:\nhttps://ruken.io/settings/emails\n\nStop these emails\nhttps://ruken.io/stop-emails/token",
    stopAt: "https://ruken.io/webhooks/stop-emails/token",
    look: {
      language: "en",
      stop,
      change,
      button: { label: "Open Floor Fifty", href: "https://ruken.io/g/floor-fifty" },
    },
  });
  const both = await mail(one, other);
  expect([both.subject, both.look]).toEqual([
    "News about your games on Ruken",
    {
      language: "en",
      stop,
      change,
      things: [
        {
          line: "You're in the Floor Fifty playtest",
          button: { label: "Open Floor Fifty", href: "https://ruken.io/g/floor-fifty" },
        },
        {
          line: "Moss Runner from your wishlist is out",
          button: { label: "Open Moss Runner", href: "https://ruken.io/g/moss-runner" },
        },
      ],
    },
  ]);
  expect(both.text.split("\n\n")).toHaveLength(5);
});

it("takes one of a player's two kinds, on or off, and nothing else", () => {
  expect(readPlayerPick({ kind: "wishlist", on: false })).toEqual({ kind: "wishlist", on: false });
  for (const bad of [
    {},
    { kind: "sales", on: true },
    { kind: "playtest", on: "yes" },
    { kind: "playtest", on: true, zone: "UTC" },
  ])
    expect(readPlayerPick(bad), JSON.stringify(bad)).toBeNull();
});

it("knows whose emails its own link stops, and believes no other", () => {
  const root = { auth: { production: false, baseURL: "", secret: "one" } },
    token = stopToken({ userId: "mia", side: "maker" }, stopEmailsKey("one"));
  expect(stopOf(root, token)).toEqual({ userId: "mia", side: "maker" });
  const [said, signature] = token.split(".");
  const someone = Buffer.from("maker:noah").toString("base64url");
  for (const bad of [
    "",
    "mia",
    said!,
    `${said}.`,
    `${someone}.${signature}`,
    `${said}.${signature}.x`,
    `${token}x`.slice(1),
  ])
    expect(stopOf(root, bad), bad).toBeNull();
  expect(stopOf(root, stopToken({ userId: "mia", side: "maker" }, stopEmailsKey("two")))).toBeNull();
  expect(() => stopOf({ auth: { ...root.auth, secret: "" } }, token)).toThrow();
  expect(stopLinks("https://ruken.io", token).page).toMatch(/^https:\/\/ruken\.io\/stop-emails\/[\w.-]+$/);
});
