<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import AppealCard from "../lib/ui/AppealCard.svelte";
  import { loadLookAgain } from "../features/actions/actions.browser.ts";
  import BuyCard from "../lib/ui/BuyCard.svelte";
  import BuyDemo from "./BuyDemo.svelte";
  import LanguageCard from "../lib/ui/LanguageCard.svelte";
  import ReportCard from "../lib/ui/ReportCard.svelte";
  import { SendCard } from "../features/sends/sends.browser.ts";
  import { pickMakerWords } from "../lib/words/maker/index.ts";
  import { pickSendWords } from "../lib/words/sends/index.ts";
  import ShareCard from "../lib/ui/ShareCard.svelte";
  import SignInAskCard from "../lib/ui/SignInAskCard.svelte";
  import VerifiedInfoCard from "../lib/ui/VerifiedInfoCard.svelte";
  import PrivateBeta from "./PrivateBeta.svelte";
  import Scene from "./Scene.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (one card, one main action). Words here are sample data a page would pass.
  const { Story } = defineMeta({ title: "Cards/Shared cards" });
  const friends = [
    { id: "ava", name: "Ava" },
    { id: "leo", name: "Leo" },
    { id: "mia", name: "Mia" },
    { id: "noah", name: "Noah" },
    { id: "zoe", name: "Zoe" },
    { id: "ben", name: "Ben" },
    { id: "sam", name: "Sam" },
  ];
  const pick = pickSendWords().pick,
    {
      rooms,
      checks: { askOnce, long },
    } = pickMakerWords("en");
  const people = friends.map(({ id, name }) => ({ handle: id, name, photoKey: null }));
  const talkShare = {
    name: "How do I get across the water?",
    talk: "jump",
    link: "https://ruken.io/g/moss-runner/talks/jump",
    signedIn: true,
    onway: () => {},
  };
  const gameShare = { name: "Moss Runner", game: "moss-runner", signedIn: true, onway: () => {} };
  const link = "https://ruken.io/@pixelfern/moss-runner";
  const languages = [
    { value: "en", label: "English" },
    { value: "es", label: "Español", aside: "Spanish" },
    { value: "fr", label: "Français", aside: "French" },
    { value: "de", label: "Deutsch", aside: "German" },
    { value: "pt", label: "Português", aside: "Portuguese" },
    { value: "ja", label: "日本語", aside: "Japanese" },
  ];
  const hide = { title: "Hide everything from Rosa", line: "You won't see their posts any more." };
</script>

{#snippet game()}<span class="thing"><Scene /></span><b>Moss Runner</b>{/snippet}

<Story asChild name="SignInAskCard, private beta">
  <PrivateBeta><Stage><SignInAskCard open onsignin={() => {}} onmake={() => {}} /></Stage></PrivateBeta>
</Story>
<Story asChild name="SignInAskCard, on the wait list">
  <PrivateBeta waiting><Stage><SignInAskCard open onsignin={() => {}} onmake={() => {}} /></Stage></PrivateBeta>
</Story>
<Story asChild name="SignInAskCard, ask">
  <Stage><SignInAskCard open onsignin={() => {}} onmake={() => {}} /></Stage>
</Story>

<Story asChild name="ShareCard, nobody picked">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} /></Stage>
</Story>
<Story asChild name="ShareCard, one picked">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} /></Stage>
</Story>
<Story asChild name="ShareCard, several picked">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava", "leo", "mia"]} /></Stage>
</Story>
<Story asChild name="ShareCard, sending">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} now="sending" /></Stage>
</Story>
<Story asChild name="ShareCard, sent">
  <Stage>
    <ShareCard
      {pick}
      open
      name="Moss Runner"
      {link}
      {friends}
      picked={["ava", "leo", "mia"]}
      now="sent"
      onundo={() => {}}
    />
  </Stage>
</Story>
<Story asChild name="ShareCard, didn't send">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} now="failed" /></Stage>
</Story>
<Story asChild name="ShareCard, undone">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} now="undone" /></Stage>
</Story>
<Story asChild name="ShareCard, all friends">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} view="friends" /></Stage>
</Story>
<Story asChild name="ShareCard, more ways">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} view="ways" /></Stage>
</Story>
<Story asChild name="ShareCard, QR code">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} view="qr" /></Stage>
</Story>
<Story asChild name="ShareCard, no friends yet">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} /></Stage>
</Story>
<Story asChild name="ShareCard, signed out">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} signedIn={false} onsignin={() => {}} /></Stage>
</Story>

<Story asChild name="ShareCard, loading">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} now="loading" /></Stage>
</Story>
<Story asChild name="ShareCard, picked beyond five">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["sam"]} /></Stage>
</Story>
<Story asChild name="ShareCard, all picked">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={friends.map(friend => friend.id)} /></Stage>
</Story>
<Story asChild name="ShareCard, undoing">
  <Stage><ShareCard {pick} open name="Moss Runner" {link} {friends} picked={["ava"]} now="undoing" /></Stage>
</Story>

<Story asChild name="SendCard, loading">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: [], now: "loading" }} /></Stage>
</Story>
<Story asChild name="SendCard, signed out">
  <Stage><SendCard {...gameShare} {link} signedIn={false} initial={{ friends: [] }} /></Stage>
</Story>
<Story asChild name="SendCard, no friends">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: [] }} /></Stage>
</Story>
<Story asChild name="SendCard, nobody">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people }} /></Stage>
</Story>
<Story asChild name="SendCard, one">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"] }} /></Stage>
</Story>
<Story asChild name="SendCard, several">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava", "leo", "mia"] }} /></Stage>
</Story>
<Story asChild name="SendCard, all friends">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, view: "friends" }} /></Stage>
</Story>
<Story asChild name="SendCard, all picked">
  <Stage>
    <SendCard {...gameShare} {link} initial={{ friends: people, picked: people.map(friend => friend.handle) }} />
  </Stage>
</Story>
<Story asChild name="SendCard, picked beyond five">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["sam"] }} /></Stage>
</Story>
<Story asChild name="SendCard, more ways">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, view: "ways" }} /></Stage>
</Story>
<Story asChild name="SendCard, QR code">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, view: "qr" }} /></Stage>
</Story>
<Story asChild name="SendCard, sending">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"], now: "sending" }} /></Stage>
</Story>
<Story asChild name="SendCard, sent">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"], now: "sent" }} /></Stage>
</Story>
<Story asChild name="SendCard, failed">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"], now: "failed" }} /></Stage>
</Story>
<Story asChild name="SendCard, undoing">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"], now: "undoing" }} /></Stage>
</Story>
<Story asChild name="SendCard, undone">
  <Stage><SendCard {...gameShare} {link} initial={{ friends: people, picked: ["ava"], now: "undone" }} /></Stage>
</Story>
<Story asChild name="SendCard, talk friends">
  <Stage><SendCard {...talkShare} initial={{ friends: people, view: "friends" }} /></Stage>
</Story>
<Story asChild name="SendCard, talk sent">
  <Stage><SendCard {...talkShare} initial={{ friends: people, picked: ["ava"], now: "sent" }} /></Stage>
</Story>
<Story asChild name="SendCard, live"><Stage><SendCard {...gameShare} {link} /></Stage></Story>

<Story asChild name="ReportCard, nothing picked">
  <Stage><ReportCard open title="Report this game" what={game} /></Stage>
</Story>
<Story asChild name="ReportCard, a reason picked">
  <Stage><ReportCard open title="Report this game" what={game} picked="It doesn't work" /></Stage>
</Story>
<Story asChild name="ReportCard, a private picture picked">
  <Stage>
    <ReportCard
      open
      title="Report this game"
      what={game}
      reasons={["A private picture shared without a yes", "It doesn't work"]}
      picked="A private picture shared without a yes"
    />
  </Stage>
</Story>
<Story asChild name="ReportCard, something else">
  <Stage><ReportCard open title="Report this game" picked="Something else" other="It asks for my password" /></Stage>
</Story>
<Story asChild name="ReportCard, with Hide everything">
  <Stage><ReportCard open title="Report this talk" picked="It's mean or hateful" {hide} hidden /></Stage>
</Story>
<Story asChild name="ReportCard, sending">
  <Stage><ReportCard open title="Report this game" picked="It doesn't work" now="sending" /></Stage>
</Story>
<Story asChild name="ReportCard, didn't send">
  <Stage><ReportCard open title="Report this game" picked="It doesn't work" now="failed" /></Stage>
</Story>
<Story asChild name="ReportCard, thanks">
  <Stage>
    <ReportCard open title="Report this talk" now="thanks" hidden gone="You won't see anything from Rosa again." />
  </Stage>
</Story>

<Story asChild name="LanguageCard, list"><Stage><LanguageCard open {languages} /></Stage></Story>
<Story asChild name="LanguageCard, typing in the search">
  <Stage><LanguageCard open {languages} looking="fr" /></Stage>
</Story>
<Story asChild name="LanguageCard, nothing found">
  <Stage><LanguageCard open {languages} looking="Klingon" /></Stage>
</Story>
<Story asChild name="LanguageCard, picked"><Stage><LanguageCard open {languages} picked="es" /></Stage></Story>
<Story asChild name="LanguageCard, saving">
  <Stage><LanguageCard open {languages} picked="es" now="saving" /></Stage>
</Story>
<Story asChild name="LanguageCard, didn't save">
  <Stage><LanguageCard open {languages} picked="es" now="failed" /></Stage>
</Story>

<Story asChild name="BuyCard, choosing"><Stage><BuyCard open name="Frog Island" price="$2.99" /></Stage></Story>
<Story asChild name="BuyCard, choosing with a saved card">
  <Stage><BuyCard open name="Frog Island" price="$2.99" saved="Visa ending 4242" /></Stage>
</Story>
<Story asChild name="BuyCard, card form loading">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="formLoading" /></Stage>
</Story>
<Story asChild name="BuyCard, card form didn't load">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="formFailed" /></Stage>
</Story>
<Story asChild name="BuyCard, filling">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="filling" /></Stage>
</Story>
<Story asChild name="BuyCard, ready">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="ready" /></Stage>
</Story>
<Story asChild name="BuyCard, paying">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="paying" /></Stage>
</Story>
<Story asChild name="BuyCard, declined">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="declined" /></Stage>
</Story>
<Story asChild name="BuyCard, no connection">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="offline" /></Stage>
</Story>
<Story asChild name="BuyCard, picking a wallet">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="walletPick" /></Stage>
</Story>
<Story asChild name="BuyCard, waiting for the wallet">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="walletWaiting" /></Stage>
</Story>
<Story asChild name="BuyCard, scan with another phone">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="walletScan" device="computer" /></Stage>
</Story>
<Story asChild name="BuyCard, wallet said no">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="walletNo" /></Stage>
</Story>
<Story asChild name="BuyCard, in the apps">
  <Stage><BuyCard open inApps name="Frog Island" price="$2.99" /></Stage>
</Story>
<Story asChild name="BuyCard, store sheet up">
  <Stage><BuyCard open inApps name="Frog Island" price="$2.99" now="storeWaiting" /></Stage>
</Story>
<Story asChild name="BuyCard, store cancelled">
  <Stage><BuyCard open inApps name="Frog Island" price="$2.99" now="storeCancelled" /></Stage>
</Story>
<Story asChild name="BuyCard, store didn't take it">
  <Stage><BuyCard open inApps name="Frog Island" price="$2.99" now="storeFailed" /></Stage>
</Story>
<Story asChild name="BuyCard, driven by the machine"><Stage><BuyDemo /></Stage></Story>
<Story asChild name="BuyCard, driven by the machine, with a saved card">
  <Stage><BuyDemo saved="Visa ending 4242" /></Stage>
</Story>
<Story asChild name="BuyCard, paid">
  <Stage><BuyCard open name="Frog Island" price="$2.99" now="paid" onplay={() => {}} /></Stage>
</Story>

<Story asChild name="AppealCard, empty"><Stage><AppealCard open /></Stage></Story>
<Story asChild name="AppealCard, typed">
  <Stage><AppealCard open value="The blood is only in the Uncensored version, which is marked 18+." /></Stage>
</Story>
<Story asChild name="AppealCard, sending">
  <Stage><AppealCard open value="The blood is only in the Uncensored version." now="sending" /></Stage>
</Story>
<Story asChild name="AppealCard, didn't send">
  <Stage><AppealCard open value="The blood is only in the Uncensored version." now="failed" /></Stage>
</Story>
<Story asChild name="AppealCard, asked"><Stage><AppealCard open now="asked" /></Stage></Story>
<Story asChild name="LookAgain, open">
  <Stage>{#await loadLookAgain() then LookAgain}<LookAgain kind="page" known="open" />{/await}</Stage>
</Story>
<Story asChild name="LookAgain, too many">
  <Stage>
    {#await loadLookAgain() then LookAgain}<LookAgain
        kind="page"
        known="open"
        sample={{
          open: true,
          typed: "I drew it myself.",
          now: "failed",
          problem: "You've asked us to look again too many times today. Try again tomorrow.",
          stuck: true,
        }}
      />{/await}
  </Stage>
</Story>
<Story asChild name="LookAgain, asked before">
  <Stage>
    {#await loadLookAgain() then LookAgain}<LookAgain
        kind="game"
        known="open"
        to={async () => ({ status: 409, problem: askOnce })}
        sample={{ open: true, typed: "It has no ads.", now: "failed", problem: askOnce, stuck: true }}
      />{/await}
  </Stage>
</Story>
<Story asChild name="LookAgain, too long">
  <Stage>
    {#await loadLookAgain() then LookAgain}<LookAgain
        kind="game"
        known="open"
        to={async () => ({ status: 400, problem: long })}
        sample={{ open: true, typed: "It has no ads.", now: "failed", problem: long }}
      />{/await}
  </Stage>
</Story>
<Story asChild name="LookAgain, asked" tags={["display"]}>
  <Stage>{#await loadLookAgain() then LookAgain}<LookAgain kind="page" known="asked" />{/await}</Stage>
</Story>
<Story asChild name="LookAgain, kept" tags={["display"]}>
  <Stage>{#await loadLookAgain() then LookAgain}<LookAgain kind="page" known="kept" />{/await}</Stage>
</Story>
<Story asChild name="AppealCard, about our AI">
  <Stage><AppealCard open line={rooms.askLine} askedLine={rooms.askedLine} /></Stage>
</Story>
<Story asChild name="AppealCard, asked about our AI">
  <Stage><AppealCard open now="asked" line={rooms.askLine} askedLine={rooms.askedLine} /></Stage>
</Story>

<Story asChild name="VerifiedInfoCard, maker tick">
  <Stage><VerifiedInfoCard open kind="maker" name="Pixel Fern" /></Stage>
</Story>
<Story asChild name="VerifiedInfoCard, studio tick">
  <Stage><VerifiedInfoCard open kind="studio" name="Moss Works" /></Stage>
</Story>
<Story asChild name="VerifiedInfoCard, no tick yet">
  <Stage><VerifiedInfoCard open kind="none" name="Sam" onhow={() => {}} /></Stage>
</Story>

<style>
  .thing {
    display: block;
    width: var(--target);
    height: var(--target);
    overflow: hidden;
    border-radius: var(--radius-small);
  }
</style>
