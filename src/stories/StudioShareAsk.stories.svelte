<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { toMonth, type AskedSharer, type ShareAskView } from "../features/money/money.browser.ts";
  import { ShareAskPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/An ask for shares" });
  const page = { visit: () => undefined };
  const one = (
    name: string | null,
    had: number,
    percent: number,
    says: AskedSharer["says"],
    who: "you" | "asker" | "both" | "" = "",
  ): AskedSharer => ({
    name,
    had,
    percent,
    says,
    you: who === "you" || who === "both",
    asker: who === "asker" || who === "both",
  });
  const mia = one("Pixel Fern", 60, 50, "yes", "asker"),
    sam = one("Sam", 0, 10, "waiting");
  const ask: ShareAskView = {
    id: "a".repeat(24),
    state: "open",
    asker: "Pixel Fern",
    handle: "pixelfern",
    yours: false,
    adult: true,
    seen: { out: true, friends: false },
    stuck: false,
    again: null,
    replaced: false,
    from: toMonth("2027-02"),
    people: [mia, one("Leo", 40, 40, "waiting", "you"), sam],
  };
  const answered = (says: "yes" | "no") => ({ ...ask, people: [mia, one("Leo", 40, 40, says, "you"), sam] });
  const loses = {
    ...ask,
    people: [one("Pixel Fern", 60, 90, "yes", "asker"), sam, one("Leo", 40, 0, "waiting", "you")],
  };
  const agreed = {
    ...ask,
    state: "agreed" as const,
    people: [mia, one("Leo", 40, 40, "yes", "you"), one("Sam", 0, 10, "yes")],
  };
  const mine = (leo: AskedSharer["says"], from: AskedSharer["says"] = "waiting") => ({
    ...ask,
    yours: true,
    people: [one("Pixel Fern", 60, 50, "yes", "both"), one("Leo", 40, 40, leo), one("Sam", 0, 10, from)],
  });
  // The longest a page's name can be, with no space to break at, and as many people as can share.
  const long = "Themossyfrogsandlanternsstudioofthenorth",
    others = Array.from({ length: 8 }, (_, n) => one(n % 2 ? "Sam " + String(n) : long, 0, 5, "waiting"));
  const crowd = {
    ...ask,
    asker: long,
    people: [one(long, 100, 55, "yes", "asker"), one(long, 0, 5, "waiting", "you"), ...others],
  };
</script>

<Story asChild name="yours to answer"><ShareAskPage {...page} open {ask} /></Story>
<Story asChild name="yours to answer, while shares are shut"><ShareAskPage {...page} {ask} /></Story>
<Story asChild name="yours to answer, once people are paid"><ShareAskPage {...page} open {ask} paid /></Story>
<Story asChild name="yours to answer, under 18"><ShareAskPage {...page} open ask={{ ...ask, adult: false }} /></Story>
<Story asChild name="yours to answer, from someone under 18 with no game out">
  <ShareAskPage {...page} open ask={{ ...ask, seen: { out: false, friends: true } }} />
</Story>
<Story asChild name="yours to answer, but someone is closing their account">
  <ShareAskPage
    {...page}
    ask={{ ...ask, stuck: true, people: [mia, one("Leo", 40, 40, "waiting", "you"), one(null, 0, 10, "waiting")] }}
  />
</Story>
<Story asChild name="losing a share"><ShareAskPage {...page} ask={loses} /></Story>
<Story asChild name="ten people with long names"><ShareAskPage {...page} open ask={crowd} /></Story>
<Story asChild name="you said yes"><ShareAskPage {...page} ask={answered("yes")} /></Story>
<Story asChild name="you said yes, with ten people">
  <ShareAskPage
    {...page}
    ask={{ ...crowd, people: crowd.people.map(person => (person.you ? { ...person, says: "yes" as const } : person)) }}
  />
</Story>
<Story asChild name="you said no"><ShareAskPage {...page} ask={answered("no")} /></Story>
<Story asChild name="changing an answer">
  <ShareAskPage {...page} open ask={answered("yes")} sample={{ changing: true }} />
</Story>
<Story asChild name="everyone said yes"><ShareAskPage {...page} ask={agreed} /></Story>
<Story asChild name="everyone said yes long ago">
  <ShareAskPage
    {...page}
    ask={{
      ...agreed,
      asker: null,
      people: agreed.people.map(person => (person.asker ? { ...person, name: null } : person)),
    }}
    begun
  />
</Story>
<Story asChild name="newer shares took their place">
  <ShareAskPage {...page} ask={{ ...agreed, replaced: true }} />
</Story>
<Story asChild name="two people with one name">
  <ShareAskPage
    {...page}
    ask={{
      ...mine("no"),
      people: [
        one("Pixel Fern", 60, 50, "yes", "both"),
        one("Sam · @sam", 40, 40, "no"),
        one("Sam · @sam-draws", 0, 10, "waiting"),
      ],
    }}
  />
</Story>
<Story asChild name="an answer that came too late">
  <ShareAskPage {...page} ask={agreed} sample={{ pressed: "no", outcome: "over" }} />
</Story>
<Story asChild name="taken back">
  <ShareAskPage {...page} {ask} sample={{ pressed: "yes", outcome: "missing" }} />
</Story>
<Story asChild name="a yes that didn't send">
  <ShareAskPage {...page} open {ask} sample={{ pressed: "yes", outcome: "offline" }} />
</Story>
<Story asChild name="a no that didn't send">
  <ShareAskPage {...page} open {ask} sample={{ pressed: "no", outcome: "offline" }} />
</Story>
<Story asChild name="too many answers">
  <ShareAskPage {...page} open {ask} sample={{ pressed: "no", outcome: "many" }} />
</Story>
<Story asChild name="signed out">
  <ShareAskPage {...page} open {ask} sample={{ pressed: "yes", outcome: "gone" }} />
</Story>
<Story asChild name="you asked"><ShareAskPage {...page} ask={mine("waiting")} /></Story>
<Story asChild name="you asked, and someone said no"><ShareAskPage {...page} ask={mine("no", "yes")} /></Story>
<Story asChild name="you asked, someone said no, and you have to wait">
  <ShareAskPage {...page} ask={{ ...mine("no", "yes"), again: "2027-01-20" }} open />
</Story>
<Story asChild name="you asked, and someone is closing their account">
  <ShareAskPage
    {...page}
    ask={{
      ...mine("no"),
      stuck: true,
      people: [one("Pixel Fern", 60, 50, "yes", "both"), one("Leo", 40, 40, "no"), one(null, 0, 10, "waiting")],
    }}
    open
  />
</Story>
<Story asChild name="you asked, someone said no, and you can change it">
  <ShareAskPage {...page} ask={mine("no", "yes")} open />
</Story>
<Story asChild name="you asked, and two said no"><ShareAskPage {...page} ask={mine("no", "no")} /></Story>
<Story asChild name="you asked again, and someone had changed their answer">
  <ShareAskPage {...page} ask={mine("no", "yes")} sample={{ pressed: "again", outcome: "changed" }} />
</Story>
<Story asChild name="you asked, and it didn't send">
  <ShareAskPage {...page} ask={mine("waiting")} sample={{ pressed: "take_back", outcome: "offline" }} />
</Story>
<Story asChild name="you asked, and everyone said yes">
  <ShareAskPage {...page} ask={{ ...mine("yes", "yes"), state: "agreed" }} />
</Story>
<Story asChild name="you took it back">
  <ShareAskPage {...page} ask={{ ...ask, yours: true, state: "taken_back", people: [] }} />
</Story>
