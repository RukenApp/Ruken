<!-- Plain shapes where rows or tiles will be, while they load (components.md section 6). No shimmer: reduced motion
     and the drunk-grandma test both want it still. -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();

  let { shape = "row", count = 3 }: { shape?: "row" | "tile"; count?: number } = $props();
</script>

<div class="skeleton {shape}" role="status" aria-label={words.common.loading} data-state="loading">
  {#each Array.from({ length: count }, (_, i) => i) as i (i)}
    {#if shape === "row"}
      <span class="row">
        <span class="pic"></span><span class="lines"><span></span><span class="short"></span></span>
      </span>
    {:else}
      <span class="tile"></span>
    {/if}
  {/each}
</div>

<style>
  .skeleton {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .skeleton.tile {
    grid-template-columns: repeat(auto-fill, minmax(min(10rem, 40%), 1fr));
  }
  .skeleton > .row {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-big);
  }
  .pic {
    flex: none;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--wash);
  }
  .lines {
    display: grid;
    flex: 1;
    gap: var(--space-2);
  }
  .lines span {
    display: block;
    height: var(--space-3);
    border-radius: var(--radius-chip);
    background: var(--wash);
  }
  .lines .short {
    width: 55%;
  }
  .skeleton > .tile {
    display: block;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-field);
    background: var(--wash);
  }
</style>
