<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { GamePageScreen, GrownUpGate, type GamePage } from "../features/games/games.browser.ts";
  import { PlaytestNotes } from "../features/playtest/playtest.browser.ts";
  import wide from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";
  import shot from "../../tests/support/sample-game/0.jpg";

  const { Story } = defineMeta({ title: "Games/Game page" });
  const game: GamePage = {
    state: "ready", name: "Orbit Hop", slug: "orbit-hop", maker: "Pixel Fern", signedIn: false, needsCheck: false,
    about: "Guide your flying saucer through the falling stars. Can you catch ten in a row?",
    age: "age_7", marks: [], tags: ["Arcade", "Relaxing"], controls: ["gamepad", "touch", "keyboard_mouse"],
    players: ["Single player"], languages: ["English"], released: new Date("2026-12-01T18:00Z"), bytes: 6250000, week: 528,
    media: [{ kind: "video", label: "Orbit Hop", src: wide, poster, length: "0:12" },
      ...["First light", "A handful", "Constellation"].map(label => ({ kind: "picture" as const, label, src: shot, poster: shot }))],
    updates: [{ title: "A faster fall", body: "Every star you catch makes the next one fall faster.",
      picture: shot, date: new Date("2026-12-08T12:00Z") }],
    achievements: [
      { earned: true, title: "First light", description: "Catch a star.", percent: 86 },
      { earned: false, title: "A handful", description: "Catch five stars.", percent: 31 },
      { earned: false, title: null, description: null, percent: 4 },
    ],
    more: [{ name: "Moss Runner", slug: "moss-runner", poster }],
  };
  const soonGame = { ...game, signedIn: true, released: new Date("2027-03-12T18:00Z") };
</script>
{#snippet playtest(action: "ask" | "asked" | "play")}
  <GamePageScreen game={soonGame} soon badge={action !== "play"} picked={action === "play"} onback={() => {}}>
    {#snippet notes(onplay)}
      <PlaytestNotes game={soonGame} soon look={{ badge: action !== "play", action }} {onplay} />
    {/snippet}
  </GamePageScreen>
{/snippet}
<Story asChild name="GamePageScreen out soon can-ask">{@render playtest("ask")}</Story>
<Story asChild name="GamePageScreen asked">{@render playtest("asked")}</Story>
<Story asChild name="GamePageScreen picked">{@render playtest("play")}</Story>
<Story asChild name="GamePageScreen ready"><GamePageScreen {game} onback={() => {}} /></Story>
<Story asChild name="GamePageScreen updates"><GamePageScreen {game} inner="updates" onback={() => {}} /></Story>
<Story asChild name="GamePageScreen achievements"><GamePageScreen {game} inner="achievements" onback={() => {}} /></Story>
<Story asChild name="GamePageScreen gone"><GamePageScreen onback={() => {}} game={{ state: "gone", name: game.name, maker: game.maker, removed: false }} /></Story>
<Story asChild name="GamePageScreen missing"><GamePageScreen onback={() => {}} game={{ state: "missing" }} /></Story>
<Story asChild name="GamePageScreen offline"><GamePageScreen onback={() => {}} game={{ state: "offline" }} /></Story>
<Story asChild name="GrownUpGate start"><GrownUpGate marks={["gore", "drugs"]} /></Story>
<Story asChild name="GrownUpGate waiting"><GrownUpGate initial="waiting" marks={["gore"]} /></Story>
<Story asChild name="GrownUpGate passed"><GrownUpGate initial="passed" marks={["gore"]} /></Story>
<Story asChild name="GrownUpGate failed"><GrownUpGate initial="failed" marks={["gore"]} /></Story>
<Story asChild name="GrownUpGate didn't load"><GrownUpGate initial="unavailable" marks={["gore"]} /></Story>
