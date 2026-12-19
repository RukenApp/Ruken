<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { previewLook, type EditorState, loadThemeEditor, GamePageScreen, GrownUpGate, type GamePage } from "../features/games/games.browser.ts";
  import { PlaytestNotes } from "../features/playtest/playtest.browser.ts";
  import wide from "./clips/wide.mp4";
  import poster from "./clips/ladder/wide/poster.jpg";
  import banner from "./orbit-banner.svg";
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
  import sets from "./game-sets.json";
  const look = { set: 263, order: [0, 1, 2, 3], font: "young" as const };
  const custom = { ...game, media: game.media.slice(1), look: previewLook(look, sets), banner };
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

<Story asChild name="GamePageScreen custom"><GamePageScreen game={custom} onback={() => {}} /></Story>
{#snippet edit(initial: EditorState, rejected = false)}
  {#await loadThemeEditor() then ThemeEditor}
    <ThemeEditor {initial} game={custom} editor={{ sets, look, held: initial === "held", rejected }} onclose={() => {}} />
  {/await}
{/snippet}
<Story asChild name="ThemeEditor rest">{@render edit("rest")}</Story>
<Story asChild name="ThemeEditor colours">{@render edit("colours")}</Story>
<Story asChild name="ThemeEditor swap">{@render edit("swap")}</Story>
<Story asChild name="ThemeEditor font">{@render edit("font")}</Story>
<Story asChild name="ThemeEditor banner">{@render edit("banner")}</Story>
<Story asChild name="ThemeEditor adding">{@render edit("adding")}</Story>
<Story asChild name="ThemeEditor saving">{@render edit("saving")}</Story>
<Story asChild name="ThemeEditor saved">{@render edit("saved")}</Story>
<Story asChild name="ThemeEditor held">{@render edit("held")}</Story>
<Story asChild name="ThemeEditor failed">{@render edit("failed")}</Story>
<Story asChild name="ThemeEditor leave">{@render edit("leave")}</Story>
<Story asChild name="ThemeEditor rejected">{@render edit("banner", true)}</Story>

<Story asChild name="GamePageScreen report"><GamePageScreen game={{ ...game, signedIn: true }} initialReport={{ phase: "rest" }} /></Story>
<Story asChild name="GamePageScreen custom report"><GamePageScreen game={{ ...custom, signedIn: true }}
  initialReport={{ phase: "rest", saved: { reason: "ads", note: "An ad after every level." } }} /></Story>
<Story asChild name="GamePageScreen report signed out"><GamePageScreen {game} initialReport={{ phase: "signedOut" }} /></Story>
<Story asChild name="GamePageScreen report own game"><GamePageScreen {game} initialReport={{ phase: "own" }} /></Story>
<Story asChild name="GamePageScreen report limited"><GamePageScreen {game} initialReport={{ phase: "limited" }} /></Story>
<Story asChild name="GamePageScreen report failed"><GamePageScreen {game} initialReport={{ phase: "failed" }} /></Story>
<Story asChild name="GamePageScreen report thanks"><GamePageScreen {game} initialReport={{ phase: "thanks" }} /></Story>
