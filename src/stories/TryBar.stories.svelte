<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { PlayScreen } from "../features/play/play.browser.ts";
  import { TryStage } from "../features/playtest/playtest.browser.ts";
  import wide from "./clips/wide.mp4";
  const { Story } = defineMeta({ title: "Play/Try bar" });
  const play = {
    game: {
      name: "Moss Runner",
      maker: "Pixel Fern",
      makerPhoto: null,
      slug: "moss-runner",
      id: "moss",
      controls: ["gamepad", "touch"],
      clips: [{ src: wide, shape: "wide" as const, poster: "" }],
    },
    frameUrl: "",
    session: { id: "", token: "" },
    onback: () => {},
  };
</script>

<Story asChild name="bar while playing">
  <TryStage><PlayScreen {...play} sample={{ state: "playing" }} /></TryStage>
</Story>
<Story asChild name="bar, menu at the foot">
  <TryStage><PlayScreen {...play} sample={{ state: "playing", place: { side: "right", height: 0.9 } }} /></TryStage>
</Story>
<Story asChild name="bar while paused">
  <TryStage><PlayScreen {...play} sample={{ state: "paused" }} /></TryStage>
</Story>
