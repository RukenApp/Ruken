<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { SearchPage } from "../features/feed/feed.browser.ts";
  import poster from "./clips/ladder/tall/poster.jpg";
  import wide from "./clips/ladder/wide/poster.jpg";
  import photo from "./clips/ladder/maker-photo.jpg";
  import Stage from "./Stage.svelte";

  const { Story } = defineMeta({ title: "Feed/SearchPage" });
  const games = [{ name: "Moss Runner", slug: "moss-runner", oneLine: "", maker: "Pixel Fern", still: poster }];
  import { words } from "../lib/words/people/en.ts";
  const tile = (name: string, maker: string, still: string) => ({
    name,
    maker,
    still,
    slug: name.toLowerCase().replace(" ", "-"),
    oneLine: "",
  });
  const browse = {
    games: [
      tile("Moss Runner", "Pixel Fern", poster),
      tile("Night Ferry", "Moss Works", wide),
      tile("Tiny Tides", "Pixel Fern", poster),
      tile("Cloud Post", "Moss Works", wide),
      tile("Lantern Hill", "Rosa Moss", poster),
    ],
    kinds: ["Puzzle", "Cozy", "Racing", "Short levels", "Story", "Cute"],
  };
  const played = [
    { name: "Night Ferry", slug: "night-ferry", poster: wide },
    { name: "Moss Runner", slug: "moss-runner", poster },
  ];
  const empty = { members: [], memberState: "none" as const };
  const members = [
    { name: "Rosa Moss Fernández-Williams", handle: "rosa-moss", photo, following: false },
    { name: "Moss Williams", handle: "moss", photo: null, following: true },
  ];
  const makers = [{ name: "Moss Works", handle: "moss-works", photo, following: false, games: 4 }];
  const signIn = words.search.signIn,
    madeGames = words.search.games;
</script>

<Story asChild name="Blank"><Stage><SearchPage onback={() => {}} query="" found={null} longest={80} /></Stage></Story>
<Story asChild name="Browse">
  <Stage><SearchPage onback={() => {}} query="" found={null} {browse} {played} longest={80} /></Stage>
</Story>
<Story asChild name="BrowseOneGame">
  <Stage>
    <SearchPage onback={() => {}} query="" found={null} browse={{ games, kinds: [] }} longest={80} />
  </Stage>
</Story>
<Story asChild name="Looking">
  <Stage><SearchPage onback={() => {}} query="moss" looking found={null} longest={80} /></Stage>
</Story>
<Story asChild name="GamesOnly">
  <Stage><SearchPage onback={() => {}} query="runner" found={{ ...empty, games, makers: [] }} longest={80} /></Stage>
</Story>
<Story asChild name="Results">
  <Stage>
    <SearchPage onback={() => {}} query="moss" {madeGames} found={{ ...empty, games, makers }} longest={80} />
  </Stage>
</Story>
<Story asChild name="Nothing">
  <Stage><SearchPage onback={() => {}} query="zzqx" found={{ ...empty, games: [], makers: [] }} longest={80} /></Stage>
</Story>
<Story asChild name="Failed">
  <Stage><SearchPage onback={() => {}} query="moss" found={null} longest={80} /></Stage>
</Story>
<Story asChild name="MembersReady">
  <Stage>
    <SearchPage
      onback={() => {}}
      query="moss"
      longest={80}
      {signIn}
      {madeGames}
      found={{ games, makers, members, memberState: "ready" }}
    />
  </Stage>
</Story>
<Story asChild name="MembersNone">
  <Stage>
    <SearchPage
      onback={() => {}}
      query="moss"
      longest={80}
      {signIn}
      {madeGames}
      found={{ games, makers, members: [], memberState: "none" }}
    />
  </Stage>
</Story>
<Story asChild name="MembersSignedOut">
  <Stage>
    <SearchPage
      onback={() => {}}
      query="moss"
      longest={80}
      {signIn}
      {madeGames}
      found={{ games, makers, members: [], memberState: "signed-out" }}
    />
  </Stage>
</Story>
<Story asChild name="MembersLimited">
  <Stage>
    <SearchPage
      onback={() => {}}
      query="moss"
      longest={80}
      {signIn}
      {madeGames}
      found={{ games, makers, members: [], memberState: "limited" }}
    />
  </Stage>
</Story>
