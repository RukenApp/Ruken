<!-- Game Pass feature section, with a phone view beside the copy. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let {
    title,
    label,
    picture,
    flip = false,
    children,
  }: {
    title: string;
    label?: string;
    picture?: string;
    flip?: boolean;
    children: Snippet;
  } = $props();
</script>

<section class:flip class:show={picture} data-state="ready">
  <div>
    {#if label}<b>{label}</b>{/if}
    <h2>{title}</h2>
    {@render children()}
  </div>
  {#if picture}<img src={picture} alt="" width="390" height="800" loading="lazy" />{/if}
</section>

<style>
  div,
  .show {
    display: grid;
    gap: var(--space-4);
    justify-items: start;
  }
  img {
    width: min(100%, var(--list-height));
    height: auto;
    justify-self: center;
    border: var(--space-2) solid var(--felt-deep);
    border-radius: var(--radius-card);
  }
  @media (min-width: 42rem) {
    .show {
      grid-template-columns: 1fr 32%;
      gap: var(--target-small);
      align-items: center;
    }
    .flip {
      grid-template-columns: 32% 1fr;
    }
    .flip img {
      order: -1;
    }
  }
</style>
