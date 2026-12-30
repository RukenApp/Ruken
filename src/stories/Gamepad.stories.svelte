<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import Button from "../lib/ui/Button.svelte";
  import FocusRing from "../lib/ui/FocusRing.svelte";
  import GamepadHelpButton from "../lib/ui/GamepadHelpButton.svelte";
  import GamepadHelpCard from "../lib/ui/GamepadHelpCard.svelte";
  import HintRow from "../lib/ui/HintRow.svelte";
  import { words } from "../lib/words/en.ts";
  import Stage from "./Stage.svelte";

  // Reference: Game Pass (the gamepad layer). A page passes its own jobs; this one is the feed's.
  const { Story } = defineMeta({ title: "Gamepad/Gamepad" });
  const jobs = (["move", "scroll", "choose", "back", "tabs", "menu-l", "menu-r", "help"] as const).map(job => ({
    job,
    label: words.pad.jobs[job],
  }));
</script>

<Story asChild name="FocusRing, glow">
  <Stage><FocusRing solid={false}><Button data-pad-first="">Play</Button></FocusRing></Stage>
</Story>
<Story asChild name="FocusRing, on a solid panel">
  <Stage><FocusRing><Button data-pad-first="">Play</Button></FocusRing></Stage>
</Story>
<Story asChild name="HintRow" tags={["display"]}><Stage pad><HintRow /></Stage></Story>
<Story asChild name="HintRow, no Close" tags={["display"]}><Stage pad><HintRow close={false} /></Stage></Story>
<Story asChild name="GamepadHelpButton" tags={["pad-only"]}><Stage pad><GamepadHelpButton /></Stage></Story>
<Story asChild name="GamepadHelpCard"><Stage pad><GamepadHelpCard open {jobs} /></Stage></Story>
<Story asChild name="GamepadHelpCard, closed" tags={["pad-only"]}><Stage pad><GamepadHelpCard {jobs} /></Stage></Story>
<Story asChild name="GamepadHelpCard, few jobs">
  <Stage pad><GamepadHelpCard open jobs={jobs.slice(0, 4)} /></Stage>
</Story>
