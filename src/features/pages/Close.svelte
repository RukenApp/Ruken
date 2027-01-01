<!-- The last band of a public page (public.html): a few words, and where to go next. Reference: Linktree. -->
<script lang="ts">
  import type { MenuLink } from "./frame/menu.ts";
  import Ways from "./Ways.svelte";

  let { title, line, ways }: { title: string; line?: string; ways: readonly MenuLink[] } = $props();
</script>

<section data-state="ready">
  <h2>{title}</h2>
  {#if line}<p>{line}</p>{/if}
  <Ways {ways} />
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    padding: 2.75rem;
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) 2rem / 1.12 var(--font-display);
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  p {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    section {
      padding: var(--space-6) var(--space-5);
      border-radius: var(--menu-radius);
    }
    h2 {
      font-size: 1.625rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h2 {
      font-size: 1.625rem;
    }
  }
</style>
