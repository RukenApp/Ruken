<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import MessagePage from "../lib/ui/MessagePage.svelte";
  import { words as w } from "../lib/words/help/en.ts";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import HelpHome from "../features/pages/help/HelpHome.svelte";
  import HelpTopic from "../features/pages/help/HelpTopic.svelte";
  import HelpAnswer from "../features/pages/help/HelpAnswer.svelte";

  // Each page stands in its frame, as on Ruken.
  const { Story } = defineMeta({ title: "Pages/Help" });
  const guide = "/help/get-your-game-on-ruken";
</script>

<Story asChild name="HelpHome">
  <main><PublicFrame path="/help" signedIn={false}><HelpHome /></PublicFrame></main>
</Story>
<Story asChild name="HelpHome some">
  <main><PublicFrame path="/help" signedIn={false}><HelpHome initialQuery="wi-fi" /></PublicFrame></main>
</Story>
<Story asChild name="HelpHome none">
  <main><PublicFrame path="/help" signedIn={false}><HelpHome initialQuery="frog hat colour" /></PublicFrame></main>
</Story>
<Story asChild name="HelpTopic">
  <main><PublicFrame path="/help/topic/making" signedIn={false}><HelpTopic topic="making" /></PublicFrame></main>
</Story>
<Story asChild name="HelpTopic making, paid">
  <main><PublicFrame path="/help/topic/making" signedIn><HelpTopic topic="making" pays /></PublicFrame></main>
</Story>
<Story asChild name="HelpTopic playing">
  <main><PublicFrame path="/help/topic/playing" signedIn><HelpTopic topic="playing" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer">
  <main><PublicFrame path="/help/acode" signedIn={false}><HelpAnswer article="acode" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer guide">
  <main>
    <PublicFrame path={guide} signedIn={false}>
      <HelpAnswer article="get-your-game-on-ruken" aiFirst={false} />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="HelpAnswer guide, later">
  <main>
    <PublicFrame path={guide} signedIn={false}><HelpAnswer article="get-your-game-on-ruken" aiFirst /></PublicFrame>
  </main>
</Story>
<Story asChild name="HelpAnswer from the guide">
  <main>
    <PublicFrame path="/help/github" signedIn={false}><HelpAnswer article="github" from={guide} /></PublicFrame>
  </main>
</Story>
<Story asChild name="HelpAnswer web-game">
  <main><PublicFrame path="/help/web-game" signedIn={false}><HelpAnswer article="web-game" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer godot">
  <main><PublicFrame path="/help/godot" signedIn={false}><HelpAnswer article="godot" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer unity">
  <main><PublicFrame path="/help/unity" signedIn={false}><HelpAnswer article="unity" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer gamemaker">
  <main><PublicFrame path="/help/gamemaker" signedIn={false}><HelpAnswer article="gamemaker" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer bevy">
  <main><PublicFrame path="/help/bevy" signedIn={false}><HelpAnswer article="bevy" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer unreal">
  <main><PublicFrame path="/help/unreal" signedIn={false}><HelpAnswer article="unreal" /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer feed">
  <main>
    <PublicFrame path="/help/how-the-feed-works" signedIn={false}>
      <HelpAnswer article="how-the-feed-works" />
    </PublicFrame>
  </main>
</Story>
<Story asChild name="HelpAnswer paid">
  <main><PublicFrame path="/help/mpaid" signedIn><HelpAnswer article="mpaid" pays /></PublicFrame></main>
</Story>
<Story asChild name="HelpHome, Ask Ruken">
  <main><PublicFrame path="/help" signedIn={false}><HelpHome chat /></PublicFrame></main>
</Story>
<Story asChild name="HelpHome none, Ask Ruken">
  <main><PublicFrame path="/help" signedIn={false}><HelpHome chat initialQuery="frog hat colour" /></PublicFrame></main>
</Story>
<Story asChild name="HelpTopic, Ask Ruken">
  <main><PublicFrame path="/help/topic/playing" signedIn><HelpTopic topic="playing" chat /></PublicFrame></main>
</Story>
<Story asChild name="HelpAnswer, Ask Ruken">
  <main><PublicFrame path="/help/acode" signedIn={false}><HelpAnswer article="acode" chat /></PublicFrame></main>
</Story>
<Story asChild name="Help 404">
  <main>
    <PublicFrame path="/help/acancel" signedIn={false}>
      <MessagePage icon="search" title={w.missing} line={w.moved} action={w.home} onaction={() => {}} />
    </PublicFrame>
  </main>
</Story>
