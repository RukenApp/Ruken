<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { SearchPage } from "../features/feed/feed.browser.ts";
  import poster from "./clips/ladder/tall/poster.jpg";
  import photo from "./clips/ladder/maker-photo.jpg";
  import Stage from "./Stage.svelte";

  const { Story } = defineMeta({ title: "Feed/SearchPage" });
  const games = [{ name: "Moss Runner", slug: "moss-runner", oneLine: "", maker: "Pixel Fern", still: poster }];
  const makers = [{ name: "Moss Works", handle: "moss", photo }];
</script>

<Story asChild name="Blank"><Stage><SearchPage onback={() => {}} query="" found={null} longest={80} /></Stage></Story>
<Story asChild name="Looking"><Stage><SearchPage onback={() => {}} query="moss" looking found={null} longest={80} /></Stage></Story>
<Story asChild name="GamesOnly"><Stage><SearchPage onback={() => {}} query="runner" found={{ games, makers: [] }} longest={80} /></Stage></Story>
<Story asChild name="Results"><Stage><SearchPage onback={() => {}} query="moss" found={{ games, makers }} longest={80} /></Stage></Story>
<Story asChild name="Nothing"><Stage><SearchPage onback={() => {}} query="zzqx" found={{ games: [], makers: [] }} longest={80} /></Stage></Story>
<Story asChild name="Failed"><Stage><SearchPage onback={() => {}} query="moss" found={null} longest={80} /></Stage></Story>
