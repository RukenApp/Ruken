<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import MessagePage from "../lib/ui/MessagePage.svelte";
  import { words as w } from "../lib/words/help/en.ts";
  import HelpHome from "../features/pages/help/HelpHome.svelte";
  import HelpTopic from "../features/pages/help/HelpTopic.svelte";
  import HelpAnswer from "../features/pages/help/HelpAnswer.svelte";

  const { Story } = defineMeta({ title: "Pages/Help" });
</script>

<Story asChild name="HelpHome"><HelpHome /></Story>
<Story asChild name="HelpHome some"><HelpHome initialQuery="wi-fi" /></Story>
<Story asChild name="HelpHome none"><HelpHome initialQuery="frog hat colour" /></Story>
<Story asChild name="HelpTopic"><HelpTopic topic="making" /></Story>
<Story asChild name="HelpTopic playing"><HelpTopic topic="playing" /></Story>
<Story asChild name="HelpAnswer"><HelpAnswer article="acode" /></Story>
<Story asChild name="HelpAnswer guide"><HelpAnswer article="get-your-game-on-ruken" /></Story>
<Story asChild name="HelpAnswer feed"><HelpAnswer article="how-the-feed-works" /></Story>
<Story asChild name="Help 404">
  <MessagePage icon="search" title={w.missing} line={w.moved} action={w.home} onaction={() => {}} />
</Story>
