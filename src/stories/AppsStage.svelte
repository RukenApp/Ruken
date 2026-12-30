<!-- Get the apps after a look at another device, and the way back from it: the same page, with a new address. Not part of the library. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Apps from "../features/pages/apps/Apps.svelte";
  import PublicStage from "./PublicStage.svelte";

  let { offered }: Pick<ComponentProps<typeof Apps>, "offered"> = $props();
  let picked = $state(true);
</script>

<PublicStage path="/apps">
  <Apps system={picked ? "windows" : "mac"} {picked} {offered} />
  <button
    type="button"
    onclick={() => {
      picked = false;
    }}
  >
    Go back
  </button>
</PublicStage>
