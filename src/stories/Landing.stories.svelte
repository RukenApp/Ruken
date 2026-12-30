<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Landing from "../features/pages/landing/Landing.svelte";
  import Wall from "../features/pages/landing/Wall.svelte";
  import feed from "../features/pages/landing/art/feed.jpg";
  import game from "../features/pages/landing/art/game.jpg";
  import play from "../features/pages/landing/art/play.jpg";
  import maker from "../features/pages/landing/art/maker-page.jpg";
  import pad from "../features/pages/landing/art/pad.jpg";

  const { Story } = defineMeta({ title: "Pages/Landing" });
  const posters = [feed, game, play, maker, pad, play].map((src, i) => ({
    src,
    slug: "sample-" + i,
    name: "Sample game " + i,
  }));
</script>

<Story name="Signed out"><Landing {posters} signedIn={false} /></Story>
<Story name="Signed in"><Landing {posters} signedIn /></Story>
<Story name="Maker band with rate"><Landing posters={[]} signedIn={false} rate={12} /></Story>
<Story name="Wall six"><Wall {posters} /></Story>
<Story name="Wall two"><Wall posters={posters.slice(0, 2)} /></Story>
<Story name="Wall empty"><Landing posters={[]} signedIn={false} /></Story>
