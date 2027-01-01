<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import AgreePage from "../features/pages/AgreePage.svelte";
  import LockedPage from "../features/pages/LockedPage.svelte";
  import WaitingPage from "../features/pages/WaitingPage.svelte";
  import PrivateBeta from "./PrivateBeta.svelte";
  import OpeningScreen from "../features/shell/OpeningScreen.svelte";
  import { loadLastPayLines } from "../features/money/money.browser.ts";
  import HeldPage from "../features/pages/HeldPage.svelte";
  import ParentAnswerPage from "../features/pages/ParentAnswerPage.svelte";
  import ConsentDialog from "../features/shell/ConsentDialog.svelte";
  import ChatThread from "../lib/ui/ChatThread.svelte";
  import CookiesNotice from "../lib/ui/CookiesNotice.svelte";
  import MessageBox from "../lib/ui/MessageBox.svelte";
  import ErrorPage from "../features/pages/ErrorPage.svelte";
  import MessagePage from "../lib/ui/MessagePage.svelte";
  import NoConnectionCard from "../lib/ui/NoConnectionCard.svelte";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import LongRead from "../features/pages/LongRead.svelte";
  import PageHead from "../features/pages/PageHead.svelte";
  import SiteFoot from "../features/pages/SiteFoot.svelte";
  import { PRIVACY_CHANGED } from "../features/pages/changed.ts";
  import { makeFormat } from "../lib/words/format.ts";
  import { pickLegalWords } from "../lib/words/legal/index.ts";
  import { privacyParts } from "../features/pages/long-read.ts";
  import { words as site } from "../lib/words/site/en.ts";
  import Stage from "./Stage.svelte";

  const LastPayLines = await loadLastPayLines();

  // Reference: Game Pass (one message, one action). Words here are sample data a page would pass.
  const { Story } = defineMeta({ title: "Pages/Pages" });
  const legal = pickLegalWords("en");
  const leaving = { date: new Date("2027-01-05T18:00Z"), maker: true };
  const { privacy } = legal;
  const reading = {
    title: privacy.title,
    short: privacy.short,
    changed: makeFormat({ language: legal.locale }).date(PRIVACY_CHANGED),
    parts: privacyParts(legal),
  };
  const teen = { kind: "open", name: "Dana", age: 16, answeredAt: null } as const;
  const answer = async (choice: "yes" | "no" | "off") =>
    choice === "yes" ? ({ kind: choice, held: true } as const) : { kind: choice };
  const messages = [
    { id: "1", who: "you" as const, text: "My Hat Pack isn't showing in the game.", when: "10:02" },
    {
      id: "2",
      who: "studio" as const,
      name: "Pixel Fern",
      text: "Sorry! Restart the game and it will be there.",
      when: "10:15",
    },
    { id: "3", who: "you" as const, text: "It's there now. Thanks!", when: "10:20" },
  ];
  import { pickInviteWords } from "../lib/words/invites/index.ts";
</script>

<script lang="ts">
  /** What the cookie card covers, which the frame tells the page. */
  let room = $state(0);
</script>

<Story asChild name="MessagePage, game gone">
  <Stage>
    <MessagePage
      icon="games"
      title="This game is gone"
      line="Pixel Fern took it off Ruken."
      action="Find another game"
      onaction={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="MessagePage, page missing">
  <Stage>
    <MessagePage
      icon="search"
      title="We can't find that page"
      line="The link may be old or have a typo."
      action="Go to the feed"
      onaction={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="ChatThread, a help thread" tags={["display"]}>
  <Stage column><ChatThread {messages} /></Stage>
</Story>
<Story asChild name="MessageBox, idle"><Stage column><MessageBox onsend={() => {}} /></Stage></Story>
<Story asChild name="MessageBox, typed">
  <Stage column><MessageBox value="Thanks, that worked." onsend={() => {}} /></Stage>
</Story>
<Story asChild name="MessageBox, sending">
  <Stage column><MessageBox value="Thanks, that worked." now="sending" /></Stage>
</Story>
<Story asChild name="MessageBox, didn't send">
  <Stage column><MessageBox value="Thanks, that worked." now="failed" onsend={() => {}} /></Stage>
</Story>
<Story asChild name="NoConnectionCard, off"><Stage><NoConnectionCard onretry={() => {}} /></Stage></Story>
<Story asChild name="NoConnectionCard, trying"><Stage><NoConnectionCard now="trying" /></Stage></Story>
<Story asChild name="NoConnectionCard, still off">
  <Stage><NoConnectionCard now="still" onretry={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, ask">
  <Stage><CookiesNotice onsave={() => {}} onwhole={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, choices">
  <Stage><CookiesNotice view="choices" onsave={() => {}} onwhole={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, saving"><Stage><CookiesNotice now="saving" /></Stage></Story>
<Story asChild name="CookiesNotice, didn't save">
  <Stage><CookiesNotice view="choices" now="failed" onsave={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, what always stays">
  <Stage><CookiesNotice view="keep" onwhole={() => {}} /></Stage>
</Story>

<Story asChild name="MessagePage, load failed">
  <Stage><ErrorPage status={500} onhome={() => {}} onretry={() => {}} /></Stage>
</Story>

<Story asChild name="Page missing, signed out">
  <main>
    <PublicFrame path="/no-such-place" next="/feed" signedIn={false}>
      <ErrorPage status={404} onhome={() => {}} />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="Page didn't load, signed out">
  <main>
    <PublicFrame path="/no-such-place" next="/feed" signedIn={false}>
      <ErrorPage status={500} onhome={() => {}} onretry={() => {}} />
    </PublicFrame>
  </main>
</Story>

<Story asChild name="CookiesNotice, with Language">
  <Stage clip><ConsentDialog onsaved={() => {}} onwhole={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, asked once more">
  <Stage clip><ConsentDialog errors onsaved={() => {}} onwhole={() => {}} /></Stage>
</Story>
<Story asChild name="CookiesNotice, beside a public page">
  <main style:--notice-room="{room}px">
    <PublicFrame path="/no-such-place" next="/feed" signedIn={false}>
      <ErrorPage status={404} onhome={() => {}} />
    </PublicFrame><ConsentDialog bind:room onsaved={() => {}} onwhole={() => {}} />
  </main>
</Story>
<Story asChild name="OpeningScreen, opening" tags={["display"]}><OpeningScreen state="opening" /></Story>
<Story asChild name="OpeningScreen, private beta" tags={["display"]}>
  <OpeningScreen state="opening" beta={pickInviteWords().beta} />
</Story>
<Story asChild name="OpeningScreen, failed"><OpeningScreen state="failed" onretry={() => {}} /></Story>
<Story asChild name="ParentAnswerPage, ask"><ParentAnswerPage details={teen} {answer} /></Story>
<Story asChild name="ParentAnswerPage, said yes">
  <ParentAnswerPage details={{ ...teen, kind: "yes", answeredAt: new Date("2026-12-05T12:00Z") }} {answer} />
</Story>
<Story asChild name="ParentAnswerPage, yes">
  <ParentAnswerPage details={teen} done={{ kind: "yes", held: true }} {answer} />
</Story>
<Story asChild name="ParentAnswerPage, no"><ParentAnswerPage details={teen} done={{ kind: "no" }} {answer} /></Story>
<Story asChild name="ParentAnswerPage, gone"><ParentAnswerPage details={{ kind: "ended" }} {answer} /></Story>

<Story asChild name="WaitingPage, by email">
  <WaitingPage name="Dana" byEmail date={new Date("2027-01-12T18:00Z")} />
</Story>
<Story asChild name="WaitingPage, by phone and no name yet">
  <WaitingPage name={null} byEmail={false} date={new Date("2027-01-12T18:00Z")} />
</Story>
<Story asChild name="AgreePage"><AgreePage /></Story>
<Story asChild name="AgreePage, not saved"><AgreePage failed /></Story>
<Story asChild name="LockedPage"><LockedPage {leaving} opens={new Date("2028-03-01")} /></Story>
<Story asChild name="LockedPage, age not known"><LockedPage {leaving} opens={null} /></Story>
<Story asChild name="HeldPage, paused">
  <HeldPage {leaving} until={new Date("2026-12-29T18:00Z")} reason="scam" onhelp={() => {}} />
</Story>
<Story asChild name="HeldPage, delete asking">
  <HeldPage
    leaving={{ ...leaving, asking: true }}
    until={new Date("2026-12-29T18:00Z")}
    reason="scam"
    onhelp={() => {}}
  />
</Story>
<Story asChild name="HeldPage, delete asking, owed money">
  <HeldPage
    {LastPayLines}
    leaving={{ ...leaving, asking: true, lastPay: { cents: 35304, way: "cant", sharers: false, late: false } }}
    until={new Date("2026-12-29T18:00Z")}
    reason="scam"
    onhelp={() => {}}
  />
</Story>
<Story asChild name="HeldPage, closed"><HeldPage {leaving} until={null} reason="other" onhelp={() => {}} /></Story>
<Story asChild name="HeldPage, can ask">
  <HeldPage {leaving} until={new Date("2026-12-29T18:00Z")} reason="scam" look="open" onhelp={() => {}} />
</Story>
<Story asChild name="HeldPage, asked">
  <HeldPage {leaving} until={new Date("2026-12-29T18:00Z")} reason="scam" look="asked" onhelp={() => {}} />
</Story>
<Story asChild name="HeldPage, closed and looked again">
  <HeldPage {leaving} until={null} reason="fraud" look="kept" onhelp={() => {}} />
</Story>

<Story asChild name="SiteFoot"><Stage><SiteFoot /></Stage></Story>
<Story asChild name="LongRead, Privacy"><Stage><LongRead lang="en" {...reading} /></Stage></Story>
<Story asChild name="LongRead, draft">
  <PageHead title={privacy.title} description={privacy.short[0]} path="/privacy" />
  <Stage>
    <LongRead lang="en" {...reading} draft={site.draft} />
  </Stage>
</Story>
<Story asChild name="Page missing, private beta">
  <main>
    <PrivateBeta>
      <PublicFrame path="/no-such-place" next="/feed" signedIn={false}>
        <ErrorPage status={404} onhome={() => {}} />
      </PublicFrame>
    </PrivateBeta>
  </main>
</Story>
