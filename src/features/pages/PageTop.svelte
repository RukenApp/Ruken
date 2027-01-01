<!-- The top of a public page to read (public.html): its one h1, what it says in a line or two, and where to go from it.
     Reference: Linktree. -->
<script lang="ts">
  import type { MenuLink } from "./frame/menu.ts";
  import Ways from "./Ways.svelte";

  let {
    title,
    line,
    day,
    ways,
  }: {
    title: string;
    line?: string;
    /** The day it was written: `on` as 2026-12-20, `text` as a person reads it. */
    day?: { on: string; text: string };
    ways?: readonly MenuLink[];
  } = $props();
</script>

<header data-state="ready">
  <h1>{title}</h1>
  {#if line}<p>{line}</p>{/if}
  {#if day}<p class="day"><time datetime={day.on}>{day.text}</time></p>{/if}
  {#if ways}<Ways {ways} first />{/if}
</header>

<style>
  header {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.25rem;
    max-width: 53.75rem;
  }
  h1 {
    margin: 0;
    font: var(--weight-text) 3.25rem / 1.04 var(--font-display);
    letter-spacing: -0.01em;
    text-wrap: balance;
    overflow-wrap: break-word;
  }
  p {
    margin: 0;
    max-width: 38em;
    font: var(--weight-text) var(--text-lg) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  .day {
    color: var(--sage);
    font-size: var(--text-md);
  }
  @media (min-width: 62.5rem) {
    h1 {
      font-size: 3.75rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    h1 {
      font-size: 2.375rem;
    }
    p:not(.day) {
      font-size: 1.125rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h1 {
      font-size: 2.375rem;
    }
  }
</style>
