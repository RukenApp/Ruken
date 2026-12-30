<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { toMonth, type FormShare, type SharesOnMoney, type StudioSharer } from "../features/money/money.browser.ts";
  import { ShareAsks, SharesCard, SharesPage } from "../features/studio/studio.browser.ts";

  const { Story } = defineMeta({ title: "Studio/Who gets a share" });
  const visit = () => undefined;
  // The longest a page's name can be, with no space to break at.
  const long = "Themossyfrogsandlanternsstudioofthenorth";
  const line = (handle: string | null, name: string, had: number, percent: number): FormShare => ({
    handle,
    name,
    had,
    percent,
  });
  const page = {
    visit,
    studio: "Pixel Fern",
    seen: { out: true, friends: false },
    instead: null,
    agreed: null,
    lines: [line(null, "Pixel Fern", 60, 60), line("leo", "Leo", 40, 40)],
  };
  const three = (sam: number) => [
    line(null, "Pixel Fern", 60, 50),
    line("leo", "Leo", 40, 40),
    line("sam", "Sam", 0, sam),
  ];
  const ten = [
    line(null, long, 100, 55),
    ...Array.from({ length: 9 }, (_, n) => line("sam-" + String(n), long + " · @sam-" + String(n), 0, 5)),
  ];

  const one = (
    name: string | null,
    percent: number,
    next: number,
    you = false,
    asked: number | null = null,
  ): StudioSharer => ({ name, you, percent, next, asked });
  const studio: SharesOnMoney["studios"][number] = {
    name: "Pixel Fern",
    handle: "pixelfern",
    yours: true,
    friends: false,
    page: "/@pixelfern/money",
    from: null,
    ask: null,
    ended: false,
    people: [one("Pixel Fern", 60, 60, true), one("Leo", 40, 40)],
  };
  const alone = { ...studio, people: [one("Pixel Fern", 100, 100, true)] };
  const asked = {
    ...studio,
    ask: { id: "a".repeat(24), waitsFor: ["Leo", "Sam"], stuck: false },
    people: [one("Pixel Fern", 60, 60, true, 50), one("Leo", 40, 40, false, 40), one("Sam", 0, 0, false, 10)],
  };
  const card = { visit, open: true };
</script>

<Story asChild name="the form"><SharesPage {...page} /></Story>
<Story asChild name="the form, just the maker">
  <SharesPage {...page} lines={[line(null, "Pixel Fern", 100, 100)]} />
</Story>
<Story asChild name="the form, once people are paid"><SharesPage {...page} paid /></Story>
<Story asChild name="the form, too much"><SharesPage {...page} lines={three(20)} /></Story>
<Story asChild name="the form, too little"><SharesPage {...page} lines={three(5)} /></Story>
<Story asChild name="the form, someone who is there already">
  <SharesPage {...page} sample={{ address: "ruken.io/@leo", twice: true }} />
</Story>
<Story asChild name="the form, changing an ask">
  <SharesPage {...page} lines={three(10)} instead={"a".repeat(24)} />
</Story>
<Story asChild name="the form, ten people with long names"><SharesPage {...page} studio={long} lines={ten} /></Story>
<Story asChild name="the form, asking"><SharesPage {...page} lines={three(10)} sample={{ busy: true }} /></Story>
<Story asChild name="the form, it didn't send">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "offline" }} />
</Story>
<Story asChild name="the form, someone who can't be added">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "person" }} />
</Story>
<Story asChild name="the form, one of two who can't be added">
  <SharesPage {...page} lines={[...three(5), line("kit", "@kit", 0, 5)]} sample={{ outcome: "person" }} />
</Story>
<Story asChild name="the form, someone who said no this week">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "wait", names: ["Leo"], from: "2027-01-20" }} />
</Story>
<Story asChild name="the form, someone who was asked today">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "today", names: ["Leo"] }} />
</Story>
<Story asChild name="the form, too many new people">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "fresh" }} />
</Story>
<Story asChild name="the form, someone is closing their account">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "leaving" }} />
</Story>
<Story asChild name="the form, the creator pool is being asked about">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "pool" }} />
</Story>
<Story asChild name="the form, no game out"><SharesPage {...page} seen={{ out: false, friends: false }} /></Story>
<Story asChild name="the form, a maker under 18"><SharesPage {...page} seen={{ out: true, friends: true }} /></Story>
<Story asChild name="the form, nothing changed"><SharesPage {...page} sample={{ outcome: "same" }} /></Story>
<Story asChild name="the form, too many asks">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "many" }} />
</Story>
<Story asChild name="the form, signed out">
  <SharesPage {...page} lines={three(10)} sample={{ outcome: "gone" }} />
</Story>
<Story asChild name="on Money, just the maker">
  <div class="studio rk-solid"><SharesCard {...card} studio={alone} /></div>
</Story>
<Story asChild name="on Money, shared">
  <div class="studio rk-solid">
    <SharesCard {...card} {studio} under={[null, "waits until Leo adds a bank or wallet"]} />
  </div>
</Story>
<Story asChild name="on Money, shared while nobody can ask" tags={["display"]}>
  <div class="studio rk-solid"><SharesCard {visit} open={false} studio={{ ...alone, page: null }} /></div>
</Story>
<Story asChild name="on Money, asked"><div class="studio rk-solid"><SharesCard {...card} studio={asked} /></div></Story>
<Story asChild name="on Money, asked before agreed shares start">
  <div class="studio rk-solid"><SharesCard {...card} studio={{ ...asked, from: toMonth("2027-02") }} /></div>
</Story>
<Story asChild name="on Money, an ask that can't finish">
  <div class="studio rk-solid">
    <SharesCard {...card} studio={{ ...asked, ask: { ...asked.ask, waitsFor: [null], stuck: true } }} />
  </div>
</Story>
<Story asChild name="on Money, all of it someone else's">
  <div class="studio rk-solid"><SharesCard {...card} studio={{ ...studio, people: [one("Leo", 100, 100)] }} /></div>
</Story>
<Story asChild name="on Money, a maker under 18">
  <div class="studio rk-solid"><SharesCard {...card} studio={{ ...studio, friends: true }} /></div>
</Story>
<Story asChild name="on Money, new shares from next month">
  <div class="studio rk-solid">
    <SharesCard
      {...card}
      studio={{
        ...studio,
        from: toMonth("2027-02"),
        people: [one("Pixel Fern", 60, 90, true), one(long, 0, 10), one("Leo", 40, 0)],
      }}
    />
  </div>
</Story>
<Story asChild name="on Money, the last ask is over">
  <div class="studio rk-solid"><SharesCard {...card} studio={{ ...studio, ended: true }} /></div>
</Story>
<Story asChild name="on Money, someone else's studio">
  <div class="studio rk-solid">
    <SharesCard
      {...card}
      small
      studio={{ ...studio, yours: false, people: [one("Pixel Fern", 60, 60), one("Leo", 40, 40, true)] }}
    />
  </div>
</Story>
<Story asChild name="on Money, asks that wait">
  <div class="studio rk-solid">
    <ShareAsks
      asks={[
        { id: "b".repeat(24), asker: long, handle: "a".repeat(30), answer: null },
        { id: "c".repeat(24), asker: "Pixel Fern", handle: "pixelfern", answer: "yes" },
        { id: "d".repeat(24), asker: "Sam", handle: null, answer: "no" },
      ]}
    />
  </div>
</Story>
