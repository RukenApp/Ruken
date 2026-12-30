<!-- Maker: a pale blue round seal; studio: a lilac square (owner, 2026-12-06 18:38 UTC). Tapping opens the
     VerifiedInfoCard, which the page owns. -->
<script lang="ts">
  import { icons } from "./icons.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { kind = "maker", onclick }: { kind?: "maker" | "studio"; onclick?: () => void } = $props();
  const label = $derived(kind === "studio" ? words.verified.studio : words.verified.maker);
</script>

<button type="button" class="tick {kind}" aria-label={label} data-state={kind} {onclick}>
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- the drawings are our own constants in icons.ts, never from a person -->
  <svg viewBox="0 0 24 24" aria-hidden="true">{@html kind === "studio" ? icons.business : icons.verified}</svg>
</button>

<style>
  .tick {
    display: inline-grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    margin: calc(var(--space-3) * -1) 0;
    padding: 0;
    border: 0;
    border-radius: var(--radius-round);
    background: none;
    cursor: pointer;
    vertical-align: middle;
  }
  svg {
    width: var(--icon-small);
    height: var(--icon-small);
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  svg :global(.vfill) {
    fill: var(--pay-light);
    stroke: var(--pay-light);
  }
  svg :global(.vtick) {
    fill: none;
    stroke: var(--felt-deep);
    stroke-width: 2.6;
  }
  .studio svg :global(.vfill) {
    fill: var(--lilac);
    stroke: var(--lilac);
  }
</style>
