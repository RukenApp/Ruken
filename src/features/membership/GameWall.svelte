<!-- Xbox Game Pass catalogue with silent Reels clips. -->
<script module lang="ts">
  export type WallClip = { label: string; src: string; poster?: string };
</script>

<script lang="ts">
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  let { clips }: { clips: WallClip[] } = $props();
</script>

{#if clips.length}
  <div class="wall" inert aria-hidden="true" data-state="ready">
    {#each clips as clip, index (index)}
      <span>
        <ClipPlayer wide={clip.src} label={clip.label} poster={clip.poster} sound={false} loop tapToPause={false}>
          {#snippet failed()}{#if clip.poster}<img src={clip.poster} alt="" />{/if}{/snippet}
        </ClipPlayer>
      </span>
    {/each}
  </div>
{/if}

<style>
  .wall {
    display: grid;
    grid-template-columns: 1.3fr 1fr;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-button);
  }
  span {
    overflow: hidden;
    border-radius: var(--radius-field);
  }
  span:first-child {
    grid-row: span 2;
  }
  span:only-child {
    grid-column: span 2;
  }
  span:last-child:nth-child(2) {
    grid-row: span 2;
  }
  .wall :global(.clip) {
    min-height: 0;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  @media (orientation: portrait) {
    .wall {
      aspect-ratio: 16 / 6;
    }
  }
  @media (max-height: 31.25rem) {
    .wall {
      aspect-ratio: 16 / 5;
    }
  }
</style>
