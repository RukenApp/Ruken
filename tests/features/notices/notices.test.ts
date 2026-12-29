import { expect, it } from "bun:test";
import { newsMail, readPick } from "../../../src/features/notices/service.ts";
import { NOTICES_SINCE, noticesOpen } from "../../../src/features/notices/gate.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words } from "../../../src/lib/words/notices/en.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { load as page } from "../../../src/routes/studio/notices/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const production = { auth: { production: true } }, preview = { auth: { production: false } };
/** Changing a letter of these, or what is kept, needs the owner's yes. */
const KEEP = "If you make games, we email you when something happens with them or your studio, like a question, a review, a sale, someone joining your team or news from Ruken. You pick what we send in your Studio. We keep what you picked and when, and when we last sent you news. We delete all of it with your account.";
const RESEND = "Resend sends our emails: codes, notes about your account, news about games you make or your studio, and a teen's ask to their parent.";

it("is shut in production until the owner's date, and open in a preview", () => {
  const last = new TestClock("2027-01-30T23:59:59Z"), first = new TestClock("2027-01-31T00:00:00Z"), since = "2027-01-31";
  expect([noticesOpen(production, null, first), noticesOpen(production, since, last), noticesOpen(production, since, first), noticesOpen(preview, null, last)]).toEqual([false, false, true, true]);
});

it("says on Privacy what makers are emailed, wherever they are, and has a day only once the owner read it", async () => {
  const says = (notices: boolean) => privacyParts(pickLegalWords("en"), { notices }).flatMap(({ bullets = [] }) => bullets);
  expect(says(true).filter(line => !says(false).includes(line))).toEqual([KEEP, RESEND]);
  expect(says(false).filter(line => !says(true).includes(line))).toEqual(["Resend sends our emails: codes, notes about your account, and a teen's ask to their parent."]);
  const open = async (root: object) => (await load({ locals: { root } } as never) as { notices: boolean }).notices;
  expect([await open(production), await open(preview)]).toEqual([noticesOpen(production), true]);
  if (NOTICES_SINCE === null) return;
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= NOTICES_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-28T19:27:29Z").toBe(true);
});

it("has no page in production before that, and sends someone under 18 back to the Studio", async () => {
  const open = (root: object, ageBand: string) => (async () => page({ locals: { root, viewer: { userId: "one", ageBand } }, request: new Request("https://ruken.io/studio/notices"), setHeaders() {} } as never))();
  if (!noticesOpen(production)) await expect(open(production, "adult")).rejects.toMatchObject({ status: 404 });
  await expect(open(preview, "teen")).rejects.toMatchObject({ status: 303, location: "/studio" });
});

it("writes in the language the maker picked", async () => {
  spoken.push("zz");
  addWords({ "./notices/zz.ts": { ...words, locale: "zz", mail: { ...words.mail, subject: "zz news" } } });
  try {
    const mail = (language: string | null) => newsMail("https://ruken.io", { email: "mia@example.com", language, news: [{ maker: null, name: "Moss Runner", slug: "moss-runner", kind: "help", n: 1 }] });
    expect([(await mail("zz")).subject, (await mail(null)).subject, (await mail("qq")).subject]).toEqual(["zz news", words.mail.subject, words.mail.subject]);
  } finally { spoken.splice(1); }
});

it("takes one kind, on or off, and nothing else", () => {
  expect(readPick({ kind: "talks", on: true })).toEqual({ kind: "talks", on: true });
  for (const bad of [{}, { kind: "talks" }, { kind: "likes", on: true }, { kind: "talks", on: "yes" }, { kind: "talks", on: true, zone: "UTC" }]) expect(readPick(bad), JSON.stringify(bad)).toBeNull();
});

it("writes how much is new, each with where to look, and how to stop it", async () => {
  const game = { maker: null, name: "Moss Runner", slug: "moss-runner" }, studio = { maker: "fern", name: "Pixel Fern", slug: null };
  const { to, subject, text } = await newsMail("https://ruken.io", { email: "mia@example.com", language: null, news: [
    { ...game, kind: "help", n: 1 }, { ...studio, kind: "reports", n: 2 }, { ...game, kind: "checks", n: 1 }, { ...studio, kind: "checks", n: 1 }, { ...game, maker: "fern", kind: "oks", n: 1 },
    { ...game, kind: "reviews", n: 3 }, { ...game, kind: "sales", n: 1 }, { ...studio, kind: "team", n: 1 }, { ...game, kind: "talks", n: 1 }] });
  expect([to, subject]).toEqual(["mia@example.com", "News from your Ruken Studio"]);
  expect(text.split("\n\n")).toEqual(["Here's what's new.",
    "A player needs help with Moss Runner.\nhttps://ruken.io/make/inbox?as=me",
    "There are 2 answers from Ruken about reports.\nhttps://ruken.io/make/inbox?as=fern",
    "There's news from Ruken about Moss Runner.\nhttps://ruken.io/make/moss-runner",
    "There's news from Ruken about Pixel Fern.\nhttps://ruken.io/make/inbox?as=fern",
    "Someone changed Moss Runner, and it needs your yes.\nhttps://ruken.io/make?as=fern",
    "Moss Runner has 3 new reviews.\nhttps://ruken.io/make/moss-runner/reviews",
    "You sold 1 extra in Moss Runner.\nhttps://ruken.io/make/moss-runner/store",
    "1 person joined Pixel Fern.\nhttps://ruken.io/studio/team/fern",
    "Moss Runner has 1 new talk.\nhttps://ruken.io/make/moss-runner/talks",
    "To pick what we email you:\nhttps://ruken.io/studio/notices"]);
});
