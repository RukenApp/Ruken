<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import AppShell from "../lib/ui/AppShell.svelte";
  import Dim from "../lib/ui/Dim.svelte";
  import LanguageButton from "../lib/ui/LanguageButton.svelte";
  import MenuBar from "../lib/ui/MenuBar.svelte";
  import RoomList from "../lib/ui/RoomList.svelte";
  import Toast from "../lib/ui/Toast.svelte";
  import TopRow from "../lib/ui/TopRow.svelte";
  import Wordmark from "../lib/ui/Wordmark.svelte";
  import IconButton from "../lib/ui/IconButton.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (the frame). Words here are sample data a page would pass, not block words.
  const { Story } = defineMeta({ title: "Frame/Frame" });
  const rooms = [
    { id: "check", label: "Games to check", count: 4 },
    { id: "reports", label: "Reports", count: 12 },
    { id: "appeals", label: "Asked to look again", count: 0 },
    { id: "payday", label: "Payday", count: 1 },
  ];
  const who = { name: "Sam", job: "Checks games" };
  const maker = {
    bg: "var(--felt-deep)",
    card: "var(--felt)",
    text: "var(--chalk)",
    soft: "var(--sage)",
    accent: "var(--lilac)",
    main: "var(--done)",
  };
</script>

<Story asChild name="AppShell, solid">
  <AppShell look="solid"><TopRow title="Leaf Jump" onback={() => {}} /></AppShell>
</Story>
<Story asChild name="AppShell, over a clip">
  <AppShell look="over-clip">
    {#snippet behind()}<Stage clip><span></span></Stage>{/snippet}<TopRow overClip onback={() => {}} />
  </AppShell>
</Story>
<Story asChild name="AppShell, maker colours">
  <AppShell look="solid" colours={maker}><TopRow title="Pixel Fern" onback={() => {}} /></AppShell>
</Story>
<Story asChild name="TopRow, with a title"><AppShell><TopRow title="Reviews" onback={() => {}} /></AppShell></Story>
<Story asChild name="TopRow, wordmark"><AppShell><TopRow /></AppShell></Story>
<Story asChild name="TopRow, signed out">
  <AppShell><TopRow title="Leaf Jump" signedOut onback={() => {}} /></AppShell>
</Story>
<Story asChild name="TopRow, gamepad in use">
  <Stage pad><AppShell><TopRow title="Leaf Jump" onback={() => {}} /></AppShell></Stage>
</Story>
<Story asChild name="TopRow, your own page">
  <AppShell>
    <TopRow title="You">{#snippet buttons()}<IconButton icon="gear" label="Settings" />{/snippet}</TopRow>
  </AppShell>
</Story>
<Story asChild name="TopRow, over a clip">
  <AppShell look="over-clip">
    {#snippet behind()}<Stage clip><span></span></Stage>{/snippet}<TopRow overClip signedOut onback={() => {}} />
  </AppShell>
</Story>
<Story asChild name="MenuBar, feed lit"><AppShell><MenuBar current="feed" /></AppShell></Story>
<Story asChild name="MenuBar, inbox has new"><AppShell><MenuBar current="you" inboxNew={3} /></AppShell></Story>
<Story asChild name="MenuBar, over a clip">
  <AppShell look="over-clip">
    {#snippet behind()}<Stage clip><span></span></Stage>{/snippet}<MenuBar overClip current="feed" inboxNew={3} />
  </AppShell>
</Story>
<Story asChild name="RoomList, closed"><AppShell><RoomList {rooms} {who} current="reports" /></AppShell></Story>
<Story asChild name="RoomList, open"><AppShell><RoomList {rooms} {who} current="reports" open /></AppShell></Story>
<Story asChild name="LanguageButton, page"><Stage><LanguageButton /></Stage></Story>
<Story asChild name="LanguageButton, on a card"><Stage><LanguageButton onCard /></Stage></Story>
<Story asChild name="Wordmark, solid" tags={["display"]}><Stage><Wordmark /></Stage></Story>
<Story asChild name="Wordmark, over a clip" tags={["display"]}><Stage clip><Wordmark overClip /></Stage></Story>
<Story asChild name="Toast, plain" tags={["display"]}>
  <Stage><Toast stays message="Saved to your games" /></Stage>
</Story>
<Story asChild name="Toast, with Undo">
  <Stage><Toast stays kind="undo" message="You unfollowed Pixel Fern" /></Stage>
</Story>
<Story asChild name="Toast, failed"><Stage><Toast stays kind="failed" message="Didn't send" /></Stage></Story>
<Story asChild name="Toast, at the top" tags={["display"]}>
  <Stage><Toast stays place="top" message="Saved to your games" /></Stage>
</Story>
<Story asChild name="Dim" tags={["display"]}><Stage><Dim /></Stage></Story>
