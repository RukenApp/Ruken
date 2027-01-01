<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import About from "../features/pages/company/About.svelte";
  import { colourCodes } from "../features/pages/company/colours.ts";
  import Licenses from "../features/pages/company/Licenses.svelte";
  import News from "../features/pages/company/News.svelte";
  import NewsPost from "../features/pages/company/NewsPost.svelte";
  import Press from "../features/pages/company/Press.svelte";
  import PublicFrame from "../features/pages/frame/PublicFrame.svelte";
  import Idea from "../features/pages/Idea.svelte";
  import PageTop from "../features/pages/PageTop.svelte";
  import Ticks from "../features/pages/Ticks.svelte";
  import CopyButton from "../lib/ui/CopyButton.svelte";
  import tokens from "../lib/ui/tokens.css?raw";
  import PrivateBeta from "./PrivateBeta.svelte";
  import Stage from "./Stage.svelte";

  // The pages stand in their frame, as on Ruken: today, with a person looking first, and later, once the AI does.
  const { Story } = defineMeta({ title: "Pages/Company" });
  const colours = colourCodes(tokens);
</script>

<Story asChild name="About, today">
  <main><PublicFrame path="/about" signedIn={false}><About signedIn={false} aiFirst={false} /></PublicFrame></main>
</Story>
<Story asChild name="About, later">
  <main><PublicFrame path="/about" signedIn={false}><About signedIn={false} aiFirst /></PublicFrame></main>
</Story>
<Story asChild name="About, signed in">
  <main><PublicFrame path="/about" signedIn><About signedIn /></PublicFrame></main>
</Story>
<Story asChild name="News"><main><PublicFrame path="/news" signedIn={false}><News /></PublicFrame></main></Story>
<Story asChild name="NewsPost, friends">
  <main><PublicFrame path="/news/friends" signedIn={false}><NewsPost id="friends" /></PublicFrame></main>
</Story>
<Story asChild name="NewsPost, with a picture">
  <main><PublicFrame path="/news/open" signedIn={false}><NewsPost id="open" /></PublicFrame></main>
</Story>
<Story asChild name="NewsPost, signed in">
  <main><PublicFrame path="/news/studio" signedIn><NewsPost id="studio" /></PublicFrame></main>
</Story>
<Story asChild name="Press, today">
  <main><PublicFrame path="/press" signedIn={false}><Press {colours} aiFirst={false} /></PublicFrame></main>
</Story>
<Story asChild name="Press, invite only">
  <PrivateBeta><main><PublicFrame path="/press" signedIn={false}><Press {colours} /></PublicFrame></main></PrivateBeta>
</Story>
<Story asChild name="Press, later">
  <main><PublicFrame path="/press" signedIn={false}><Press {colours} aiFirst /></PublicFrame></main>
</Story>
<Story asChild name="Licenses">
  <main><PublicFrame path="/licenses" signedIn={false}><Licenses /></PublicFrame></main>
</Story>

<Story asChild name="PageTop, with a day" tags={["display"]}>
  <Stage><PageTop title="Ruken is open" day={{ on: "2026-12-20", text: "December 20, 2026" }} /></Stage>
</Story>
<Story asChild name="Ticks, another drawing" tags={["display"]}>
  <Stage><Ticks icon="block" lines={["Ruken has no ads."]} /></Stage>
</Story>
<Story asChild name="Idea, with a button under its heading">
  <Stage>
    <Idea title="Ruken in one paragraph" text="Ruken is a website for quick, fun games.">
      {#snippet below()}<CopyButton main text="Ruken is a website for quick, fun games." />{/snippet}
    </Idea>
  </Stage>
</Story>
