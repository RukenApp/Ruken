<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { rukenGameTiles } from "../features/games/games.browser.ts";
  import game from "../features/pages/landing/art/game.jpg";
  import play from "../features/pages/landing/art/play.jpg";
  import maker from "../features/pages/landing/art/maker-page.jpg";
  import PrivateBeta from "./PrivateBeta.svelte";
  import Home from "../features/pages/home/Home.svelte";
  import type { HomePick } from "../features/pages/home/picks.ts";
  import PublicStage from "./PublicStage.svelte";
  import tallPoster from "./clips/ladder/tall/poster.jpg";
  import tall240 from "./clips/ladder/tall/240.mp4";
  import wide240 from "./clips/small.mp4";
  import wide360 from "./clips/ladder/wide/360.mp4";
  import widePoster from "./clips/ladder/wide/poster.jpg";

  const { Story } = defineMeta({ title: "Pages/Home" });
  // What the page at `/` passes.
  const page = { games: rukenGameTiles("en"), choose: "/how-we-choose", makers: "/for-makers" };
  const pick: HomePick = {
    slug: "floor-fifty",
    name: "Floor Fifty",
    line: "Bounce higher, race together.",
    maker: "SNEKPRTY",
    makerAt: "@snekprty",
    today: true,
    shape: 1280 / 648,
    clip: {
      poster: widePoster,
      files: [
        { size: 240, url: wide240 },
        { size: 360, url: wide360 },
      ],
    },
    controls: ["gamepad"],
    stills: [],
  };
  const pictures: HomePick = {
    ...pick,
    slug: "orbit-hop",
    name: "Orbit Hop and the Very Long Way Home",
    maker: "Pixel Fern",
    makerAt: null,
    today: false,
    line: "Hop from moon to moon, and land before your air runs out.",
    controls: ["gamepad", "touch", "keyboard_mouse"],
    stills: [
      { src: game, alt: "A sample picture" },
      { src: play, alt: "Another sample picture" },
      { src: maker, alt: "A third sample picture" },
    ],
  };
  const upright: HomePick = {
    ...pick,
    clip: { contained: true, poster: tallPoster, files: [{ size: 240, url: tall240 }] },
  };
</script>

<Story asChild name="picked today"><PublicStage><Home {...page} {pick} /></PublicStage></Story>
<Story asChild name="our pick, with pictures"><PublicStage><Home {...page} pick={pictures} /></PublicStage></Story>
<Story asChild name="with why we picked it">
  <PublicStage><Home {...page} pick={pictures} why="A sample note. The owner writes the real one." /></PublicStage>
</Story>
<Story asChild name="an upright clip"><PublicStage><Home {...page} pick={upright} /></PublicStage></Story>
<Story asChild name="private beta">
  <PrivateBeta><PublicStage><Home {...page} {pick} /></PublicStage></PrivateBeta>
</Story>
<Story asChild name="private beta, on the wait list">
  <PrivateBeta waiting><PublicStage sample="menu"><Home {...page} {pick} /></PublicStage></PrivateBeta>
</Story>
<Story asChild name="no game"><PublicStage><Home {...page} pick={null} /></PublicStage></Story>
<Story asChild name="AI looks first"><PublicStage><Home {...page} {pick} ai /></PublicStage></Story>
<Story asChild name="gamepad in use"><PublicStage pad><Home {...page} {pick} /></PublicStage></Story>
