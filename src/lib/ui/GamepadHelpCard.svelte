<!-- The gamepad help card (components.md sections 3 and 8), which opens on the gamepad's middle button or the
     GamepadHelpButton (`PAD_HELP`). GamepadHelp.svelte draws it. Its code comes once there is a gamepad, as the gamepad keyboard's
     does (AppShell), so a first load leaves it out and the card still opens whole with no connection. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import type GamepadHelp from "./GamepadHelp.svelte";
  import Later from "./Later.svelte";
  import { PAD_HELP, padConnected } from "../pad/pad-focus.ts";

  let { jobs, open = $bindable(false) }: ComponentProps<typeof GamepadHelp> = $props();

  let early = $state(false);
  $effect(() => {
    const ask = () => (open = true);
    const plugged = () => (early = true);
    if (padConnected()) plugged();
    addEventListener("gamepadconnected", plugged);
    addEventListener(PAD_HELP, ask);
    return () => {
      removeEventListener("gamepadconnected", plugged);
      removeEventListener(PAD_HELP, ask);
    };
  });
</script>

<Later bind:open {early} load={() => import("./GamepadHelp.svelte")} {jobs} />
