import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { NOTICE_TEXTS_SINCE, noticeTextsOpen } from "../../../src/features/texts/gate.ts";
import { awake, isZone } from "../../../src/features/texts/hours.ts";
import { answerText, extraText, playtestText, wishlistText } from "../../../src/features/texts/notice-words.ts";
import { readChoice, wordsOfYes } from "../../../src/features/texts/service.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";
import { textIn, twilioSignature } from "../../../src/features/texts/twilio.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { TestClock } from "../../support/test-clock.ts";

it("is shut on ruken.io until the Privacy page no longer says we send only codes and account notes", () => {
  const onlyCodes = JSON.stringify(pickLegalWords("en").privacy).includes(
    "We only text codes, notes about your account, and a teen's ask to their parent.",
  );
  if (onlyCodes) expect(NOTICE_TEXTS_SINCE).toBeNull();
  const clock = new TestClock("2027-06-01T00:00:00Z");
  const open = (production: boolean, since: string | null) => noticeTextsOpen({ auth: { production } }, since, clock);
  expect([open(false, null), open(true, null), open(true, "2027-06-02"), open(true, "2027-06-01")]).toEqual([
    true,
    false,
    false,
    true,
  ]);
  if (NOTICE_TEXTS_SINCE === null) return;
  expect(new Date(NOTICE_TEXTS_SINCE).toISOString().slice(0, 10)).toBe(NOTICE_TEXTS_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= NOTICE_TEXTS_SINCE).toBe(true);
});

it("words each notice as drawn, with one link to our own site, and always says how to stop", () => {
  expect(playtestText(messages.texts, "ruken.io", { game: "Leaf Jump", slug: "leaf-jump" })).toBe(
    "Ruken: You're in the Leaf Jump playtest. ruken.io/g/leaf-jump Reply STOP to stop.",
  );
  expect(
    extraText(messages.texts, "ruken.io", {
      maker: "Pixel Fern",
      extra: "Frog Island",
      game: "Moss Runner",
      slug: "moss-runner",
    }),
  ).toBe("Ruken: Pixel Fern added Frog Island to Moss Runner. ruken.io/g/moss-runner Reply STOP to stop.");
  expect(wishlistText(messages.texts, "ruken.io", { game: "Neon Drift", slug: "neon-drift" })).toBe(
    "Ruken: Neon Drift from your wishlist is out. ruken.io/g/neon-drift Reply STOP to stop.",
  );
  expect(answerText(messages.texts, "ruken.io")).toBe(
    "Ruken: A person at Ruken answered you. ruken.io/inbox Reply STOP to stop.",
  );
});

it("fits one text however long the names are, and never cuts the link or how to stop", () => {
  const long = "A very long name that goes on and on ".repeat(3).trim(),
    slug = "a-slug-that-is-about-forty-letters-long";
  for (const text of [
    playtestText(messages.texts, "ruken.io", { game: long, slug }),
    wishlistText(messages.texts, "ruken.io", { game: long, slug }),
    extraText(messages.texts, "ruken.io", { maker: long, extra: long, game: long, slug }),
  ]) {
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toEndWith(` ruken.io/g/${slug} Reply STOP to stop.`);
    expect(text).toContain("...");
  }
});

it("gives an English text one part, also where a name in it needs the wider letters", () => {
  const text = extraText(messages.texts, "ruken.io", {
    maker: "Zo\u00eb \u{1f3ae}",
    extra: "Frog Island and the Lost Temple",
    game: "Moss",
    slug: "moss",
  });
  expect(text.length).toBeLessThanOrEqual(70);
  expect(text).toEndWith(" ruken.io/g/moss Reply STOP to stop.");
});

it("is day from 9:00 until 20:00 where the person is, through the clock changes", () => {
  const at = (time: string, zone = "America/New_York") => awake(zone, Date.parse(time));
  expect(
    ["2026-12-01T13:59:59Z", "2026-12-01T14:00:00Z", "2026-12-02T00:59:59Z", "2026-12-02T01:00:00Z"].map(time =>
      at(time),
    ),
  ).toEqual([false, true, true, false]);
  // An hour earlier by UTC in summer.
  expect(["2027-07-01T12:59:59Z", "2027-07-01T13:00:00Z"].map(time => at(time))).toEqual([false, true]);
  expect(at("2026-12-01T05:00:00Z")).toBe(false);
  expect(at("2026-12-01T14:00:00Z", "America/Los_Angeles")).toBe(false);
  expect(at("2026-12-01T14:00:00Z", "Nowhere/Here")).toBe(false);
  expect(["America/Toronto", "Nowhere/Here", "", "x".repeat(65)].map(isZone)).toEqual([true, false, false, false]);
});

it("takes one switch, on or off, with a real time zone, and nothing else", () => {
  const good = { kind: "extra", on: true, zone: "America/Chicago" };
  expect(readChoice(good)).toEqual(good as never);
  // A no is never refused over a zone.
  for (const zone of [good.zone, "Etc/Unknown", undefined])
    expect(readChoice({ ...good, on: false, zone })).toEqual({ kind: good.kind, on: false, zone: null } as never);
  for (const bad of [
    {},
    { ...good, kind: "likes" },
    { ...good, on: "yes" },
    { ...good, zone: "Mars/Base" },
    { ...good, zone: undefined },
    { ...good, words: "mine" },
  ])
    expect(readChoice(bad)).toBeNull();
});

it("keeps every word the card showed beside the switch, with what the carriers ask for", () => {
  const words = wordsOfYes("playtest", "en");
  for (const said of [
    "Texts we send",
    "Playtest invites",
    "When a maker lets you in",
    "Reply STOP",
    "Message and data rates may apply.",
  ])
    expect(words).toContain(said);
  expect(words).not.toContain("New extras");
  const card = readFileSync("src/features/texts/TextsWeSend.svelte", "utf8");
  for (const shown of ["w.title", "w.line", "w.kinds[kind].title", "w.kinds[kind].line", "w.fine"])
    expect(card).toContain(shown);
});

const url = "https://ruken.io/webhooks/twilio",
  token = "12345",
  services = { account: "MGaccount", news: "MGnews" };
function call(
  fields: Record<string, string>,
  {
    signature,
    headers = {},
    key = token,
    to = url,
  }: { signature?: string | null; headers?: Record<string, string>; key?: string; to?: string } = {},
) {
  const body = new URLSearchParams(fields),
    signed = signature === undefined ? twilioSignature(key, url, body) : signature;
  return new Request(to, {
    method: "POST",
    body: body.toString(),
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      ...(signed !== null && { "x-twilio-signature": signed }),
      ...headers,
    },
  });
}
const text = { From: "+13125550142", To: "+17175277775", Body: "STOP", MessagingServiceSid: "MGnews" };

it("signs as Twilio's own example does", () => {
  // https://www.twilio.com/docs/usage/security#validating-signatures-from-twilio
  const fields = new URLSearchParams({
    CallSid: "CA1234567890ABCDE",
    Caller: "+14158675309",
    Digits: "1234",
    From: "+14158675309",
    To: "+18005551212",
  });
  expect(twilioSignature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", fields)).toBe(
    "RSOYDt4T1cUTdK1PDd93/VVr8B8=",
  );
});

it("believes only a call Twilio signed for this address, and none while there is no token", async () => {
  const settings = { signingToken: token, services };
  expect(await textIn(call(text), settings)).toEqual({ from: "+13125550142", line: "news", says: "stop" });
  for (const wrong of [
    call(text, { signature: null }),
    call(text, { signature: "" }),
    call(text, { signature: "nonsense" }),
    call(text, { key: "other" }),
    call(text, { to: url + "?a=1" }),
    call({ ...text, From: "+13125550199" }, { signature: twilioSignature(token, url, new URLSearchParams(text)) }),
    call({ ...text, Body: "x".repeat(20_000) }),
  ])
    expect(await textIn(wrong, settings)).toBeNull();
  expect(await textIn(call(text, { key: "" }), { signingToken: "", services })).toBeNull();
});

it("knows STOP and START in Twilio's words, and which of our numbers was texted", async () => {
  const says = async (fields: Record<string, string>) =>
    (await textIn(call({ ...text, ...fields }), { signingToken: token, services }))?.says;
  for (const Body of ["STOP", "stop", " Stop. ", "unsubscribe", "QUIT", "STOPALL"])
    expect(await says({ Body })).toBe("stop");
  for (const Body of ["START", "start!", "unstop"]) expect(await says({ Body })).toBe("start");
  for (const Body of ["HELP", "please stop asking", "", "hello"]) expect(await says({ Body })).toBe("other");
  expect(await says({ Body: "arrêt", OptOutType: "STOP" })).toBe("stop");
  expect(
    (await textIn(call({ ...text, MessagingServiceSid: "MGaccount" }), { signingToken: token, services }))?.line,
  ).toBe("account");
});
