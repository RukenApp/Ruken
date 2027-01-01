<script module lang="ts">
  import photo from "./clips/ladder/maker-photo.jpg";
  import { defineMeta } from "@storybook/sveltekit";
  import { PlayScreen, type GameNote, type MakeReporter } from "../features/play/play.browser.ts";
  import PlayExtrasStage from "./PlayExtrasStage.svelte";
  import wide from "./clips/wide.mp4";
  import tall from "./clips/ladder/tall/240.mp4";
  const { Story } = defineMeta({ title: "Play/PlayScreen" });
  const game = {
    name: "Moss Runner",
    maker: "Pixel Fern",
    makerPhoto: photo,
    slug: "moss-runner",
    id: "moss",
    controls: ["gamepad", "keyboard_mouse"],
    clips: [
      { src: wide, shape: "wide", poster: "" },
      { src: tall, shape: "upright", poster: "" },
    ],
  };
  const props = { game, frameUrl: "", session: { id: "", token: "" }, onback: () => {} };
  const pass = {
    name: "Moss Pass",
    code: "moss-pass",
    kind: "pass" as const,
    says: "4 new levels and the gold frog hat.",
    priceCents: 499,
  };
  const extras = [
    pass,
    { name: "Frog Island" },
    { name: "Night colours", code: "night", says: "The whole game at night", owned: true },
  ];
  // The longest name and words an extra may have.
  const long = {
    name: "Thunderstorm Lighthouse Adventures Boxes",
    priceCents: 3999,
    picture: null,
    says: "Thirty stormy levels round the lighthouse, with a lantern to carry and a boat to steer. "
      .repeat(4)
      .slice(0, 300),
  };
  /** A game that has just earned these, with the notes coming and going as they do in a real play. */
  const earned =
    (...titles: string[]): MakeReporter =>
    (_session, tell) => {
      for (const title of titles) tell({ kind: "achievement", title, percent: 12 } satisfies GameNote);
      return { earn() {} };
    };
  /** A game that has earned nothing yet, and earns one when a test says so. */
  const later: MakeReporter = (_session, tell) => {
    window.addEventListener("story-earns", () => tell({ kind: "achievement", title: "Coin keeper", percent: 12 }), {
      once: true,
    });
    return { earn() {} };
  };
</script>

<Story asChild name="closed"><PlayScreen {...props} sample={{ state: "playing" }} /></Story>
<Story asChild name="closedlow">
  <PlayScreen {...props} sample={{ state: "playing", place: { side: "left", height: 0.58 } }} />
</Story>
<Story asChild name="closedright">
  <PlayScreen {...props} sample={{ state: "playing", place: { side: "right", height: 0.25 } }} />
</Story>
<Story asChild name="drag">
  <PlayScreen {...props} sample={{ state: "playing", dragging: true, place: { side: "left", height: 0.4 } }} />
</Story>
<Story asChild name="ach">
  <PlayScreen
    {...props}
    sample={{ state: "playing", note: { kind: "achievement", title: "Coin keeper", percent: 12 } }}
  />
</Story>
<Story asChild name="ach.anew">
  <PlayScreen
    {...props}
    sample={{ state: "playing", note: { kind: "achievement", title: "Coin keeper", percent: null } }}
  />
</Story>
<Story asChild name="ach few">
  <PlayScreen
    {...props}
    sample={{ state: "playing", note: { kind: "achievement", title: "Coin keeper", percent: "few" } }}
  />
</Story>
<Story asChild name="ach long">
  <PlayScreen
    {...props}
    sample={{
      state: "playing",
      place: { side: "right", height: 0 },
      note: { kind: "achievement", title: "Keeper of every last coin in the old pond", percent: 100 },
    }}
  />
</Story>
<Story asChild name="ach two">
  <PlayScreen {...props} reporter={earned("Coin keeper", "Pond hopper")} sample={{ state: "playing" }} />
</Story>
<Story asChild name="ach later"><PlayScreen {...props} reporter={later} sample={{ state: "playing" }} /></Story>
<Story asChild name="ach held">
  <PlayScreen {...props} reporter={earned("Coin keeper")} sample={{ state: "paused" }} />
</Story>
<Story asChild name="xgot">
  <PlayScreen {...props} sample={{ state: "playing", note: { kind: "owned", name: "Frog Island" } }} />
</Story>
<Story asChild name="ach in a test">
  <PlayScreen
    {...props}
    sample={{
      state: "playing",
      note: { kind: "achievement", title: "Keeper of every last coin in the old pond", percent: null, test: true },
    }}
  />
</Story>
<Story asChild name="xgot in a test">
  <PlayScreen {...props} sample={{ state: "playing", note: { kind: "owned", name: long.name, test: true } }} />
</Story>
<Story asChild name="open"><PlayScreen {...props} sample={{ state: "paused" }} /></Story>
<Story asChild name="openright">
  <PlayScreen {...props} sample={{ state: "paused", place: { side: "right", height: 0.25 } }} />
</Story>
<Story asChild name="open muted"><PlayScreen {...props} sample={{ state: "paused", muted: true }} /></Story>
<Story asChild name="open fullscreen"><PlayScreen {...props} sample={{ state: "paused", full: true }} /></Story>
<Story asChild name="open offline"><PlayScreen {...props} sample={{ state: "paused", offline: true }} /></Story>
<Story asChild name="open without kit or fullscreen">
  <PlayScreen {...props} sample={{ state: "paused", noControls: true }} />
</Story>
<Story asChild name="open with extras"><PlayExtrasStage panel="open" rows={extras} /></Story>
<Story asChild name="open with extras offline"><PlayExtrasStage panel="open" rows={extras} offline /></Story>
<Story asChild name="extras"><PlayExtrasStage rows={extras} /></Story>
<Story asChild name="extras long">
  <PlayExtrasStage
    rows={[
      { ...pass, ...long, code: "moss-pass" },
      { ...long, id: "long" },
    ]}
  />
</Story>
<Story asChild name="extras buying off"><PlayExtrasStage rows={extras} state="paused" /></Story>
<Story asChild name="extras in a test"><PlayExtrasStage rows={extras} test /></Story>
<Story asChild name="extras loading"><PlayExtrasStage reads="loading" /></Story>
<Story asChild name="extras failed"><PlayExtrasStage reads="failed" /></Story>
<Story asChild name="needs a gamepad"><PlayScreen {...props} sample={{ state: "needs-pad" }} /></Story>
<Story asChild name="needs another browser"><PlayScreen {...props} sample={{ state: "needs-browser" }} /></Story>
<Story asChild name="restart"><PlayScreen {...props} sample={{ state: "paused", panel: "restart" }} /></Story>
<Story asChild name="problem"><PlayScreen {...props} sample={{ state: "paused", panel: "problem" }} /></Story>
<Story asChild name="problem.unsafe">
  <PlayScreen {...props} sample={{ state: "paused", panel: "problem.unsafe" }} />
</Story>
<Story asChild name="problemsent"><PlayScreen {...props} sample={{ state: "paused", panel: "problemsent" }} /></Story>
<Story asChild name="problemsent.unsafe">
  <PlayScreen {...props} sample={{ state: "paused", panel: "problemsent.unsafe" }} />
</Story>
<Story asChild name="problem picked">
  <PlayScreen {...props} sample={{ state: "paused", panel: "problem", report: "picked" }} />
</Story>
<Story asChild name="problem busy">
  <PlayScreen {...props} sample={{ state: "paused", panel: "problem", report: "busy" }} />
</Story>
<Story asChild name="problem failed">
  <PlayScreen {...props} sample={{ state: "paused", panel: "problem", report: "failed" }} />
</Story>
<Story asChild name="game"><PlayScreen {...props} sample={{ state: "getting-ready" }} /></Story>
<Story asChild name="game.fail"><PlayScreen {...props} sample={{ state: "failed" }} /></Story>
<Story asChild name="game.fail.again"><PlayScreen {...props} sample={{ state: "failed-again" }} /></Story>
<Story asChild name="game.fail.again.told"><PlayScreen {...props} sample={{ state: "told-maker" }} /></Story>
