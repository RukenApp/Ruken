<!-- The main menu inside a page that draws its own background (a game's page, its reviews and its talks), in that page's
     colours. The frame hands it over only on a computer, where it stands down the left edge. -->
<script lang="ts">
  import { getContext } from "svelte";
  import { FRAME, type FrameContext } from "./connection.ts";

  const frame = getContext<FrameContext | undefined>(FRAME);
</script>

{#if frame?.menu}<div>{@render frame.menu()}</div>{/if}

<style>
  div {
    display: contents;
    --chalk: var(--pg-text);
    --felt-raised: var(--pg-card);
  }
</style>
