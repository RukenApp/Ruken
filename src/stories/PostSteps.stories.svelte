<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PostSteps } from "../features/studio/studio.browser.ts";
  import poster from "./clips/ladder/tall/poster.jpg";
  import preview from "./clips/ladder/tall/240.mp4";

  const { Story } = defineMeta({ title: "Studio/Post a fan clip" });
  const game = { name: "Moss Runner", slug: "moss", maker: "Pixel Fern", poster, off: false };
  const games = [game, { ...game, name: "Bog Bash", slug: "bog", maker: "Marsh Co.", off: true }];
  const start = {
    games,
    picked: null,
    post: null,
    says: "",
    replace: false,
    name: "Rosa",
    young: false,
    preview: true,
    bounds: { bytes: 95000000, least: 15000, most: 60500, letters: 100, atOnce: 2, anHour: 3, aDay: 5, kept: 100 },
  };
  const picked = { ...start, picked: game },
    text = "Level 4 without one hit. Took me all night.";
  const replacement = {
    ...picked,
    replace: true,
    post: "p".repeat(24),
    picked: { ...game, name: "Night Lap" },
    says: text,
  };
</script>

<Story asChild name="games played and clips off"><PostSteps {start} /></Story>
<Story asChild name="nothing played"><PostSteps start={{ ...start, games: [] }} /></Story>
<Story asChild name="from a game"><PostSteps start={picked} /></Story>
<Story asChild name="resume an uploaded draft">
  <PostSteps start={{ ...picked, post: "p".repeat(24), uploaded: true, says: text }} />
</Story>
<Story asChild name="pick another video"><PostSteps start={replacement} /></Story>
<Story asChild name="sending"><PostSteps start={picked} sample={{ step: "file", phase: "going" }} /></Story>
<Story asChild name="long game name">
  <PostSteps start={{ ...picked, picked: { ...game, name: "TheLongRoadBackToTheMossyPond".repeat(2) } }} />
</Story>
<Story asChild name="writing during upload">
  <PostSteps start={replacement} sample={{ step: "say", phase: "going", preview }} />
</Story>
<Story asChild name="sent"><PostSteps {start} sample={{ step: "sent", phase: "empty" }} /></Story>
