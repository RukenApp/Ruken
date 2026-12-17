<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import ChatThread from "../lib/ui/ChatThread.svelte";
  import CookiesNotice from "../lib/ui/CookiesNotice.svelte";
  import MessageBox from "../lib/ui/MessageBox.svelte";
  import ErrorPage from "../features/pages/ErrorPage.svelte";
  import MessagePage from "../lib/ui/MessagePage.svelte";
  import NoConnectionCard from "../lib/ui/NoConnectionCard.svelte";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (one message, one action). Words here are sample data a page would pass.
  const { Story } = defineMeta({ title: "Pages/Pages" });
  const messages = [
    { id: "1", who: "you" as const, text: "My Hat Pack isn't showing in the game.", when: "10:02" },
    { id: "2", who: "studio" as const, name: "Pixel Fern", text: "Sorry! Restart the game and it will be there.", when: "10:15" },
    { id: "3", who: "you" as const, text: "It's there now. Thanks!", when: "10:20" },
  ];
</script>

<Story asChild name="MessagePage, game gone">
  <Stage><MessagePage icon="games" title="This game is gone" line="Pixel Fern took it off Ruken." action="Find another game" onaction={() => {}} /></Stage>
</Story>
<Story asChild name="MessagePage, page missing">
  <Stage><MessagePage icon="search" title="We can't find that page" line="The link may be old or have a typo." action="Go to the feed" onaction={() => {}} /></Stage>
</Story>
<Story asChild name="ChatThread, a help thread" tags={["display"]}><Stage column><ChatThread {messages} /></Stage></Story>
<Story asChild name="MessageBox, idle"><Stage column><MessageBox onsend={() => {}} /></Stage></Story>
<Story asChild name="MessageBox, typed"><Stage column><MessageBox value="Thanks, that worked." onsend={() => {}} /></Stage></Story>
<Story asChild name="MessageBox, sending"><Stage column><MessageBox value="Thanks, that worked." now="sending" /></Stage></Story>
<Story asChild name="MessageBox, didn't send"><Stage column><MessageBox value="Thanks, that worked." now="failed" onsend={() => {}} /></Stage></Story>
<Story asChild name="NoConnectionCard, off"><Stage><NoConnectionCard onretry={() => {}} /></Stage></Story>
<Story asChild name="NoConnectionCard, trying"><Stage><NoConnectionCard now="trying" /></Stage></Story>
<Story asChild name="NoConnectionCard, still off"><Stage><NoConnectionCard now="still" onretry={() => {}} /></Stage></Story>
<Story asChild name="CookiesNotice, choices"><Stage><CookiesNotice onsave={() => {}} onwhole={() => {}} /></Stage></Story>
<Story asChild name="CookiesNotice, saving"><Stage><CookiesNotice now="saving" /></Stage></Story>
<Story asChild name="CookiesNotice, didn't save"><Stage><CookiesNotice now="failed" onsave={() => {}} /></Stage></Story>
<Story asChild name="CookiesNotice, what always stays"><Stage><CookiesNotice view="keep" onwhole={() => {}} /></Stage></Story>

<Story asChild name="MessagePage, load failed">
  <Stage><ErrorPage status={500} onhome={() => {}} /></Stage>
</Story>
