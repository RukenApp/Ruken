<!-- One idea on a public page (public.html): its heading on the left and what it says on the right, or under it on a
     phone held upright, with a thin line above. Reference: Linktree. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "../../lib/ui/Icon.svelte";

  let {
    title,
    line,
    below,
    text,
    children,
    way,
  }: {
    title: string;
    /** A few words under the heading. */
    line?: string;
    /** Something to press under the heading. */
    below?: Snippet;
    /** What it says, in a paragraph. */
    text?: string;
    /** Anything more than words: steps, notes, pictures. */
    children?: Snippet;
    /** Where to read more, on Ruken or off it. */
    way?: { label: string; href: string };
  } = $props();
</script>

<section data-state="ready">
  <div>
    <h2>{title}</h2>
    {#if line}<p>{line}</p>{/if}
    {@render below?.()}
  </div>
  <div>
    {#if text}<p class="text">{text}</p>{/if}
    {@render children?.()}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The page holds the full address, and links.test.ts checks it. -->
    {#if way}<a href={way.href}>{way.label}<Icon name="next" size="small" /></a>{/if}
  </div>
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 1.25rem 3.5rem;
    align-items: start;
    padding: 2.75rem 0;
    border-top: var(--thin-line) solid var(--site-line);
  }
  section:last-child {
    padding-bottom: 0;
  }
  div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 1.125rem;
    justify-items: start;
    min-width: 0;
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
  .text {
    max-width: 38em;
    font-size: var(--text-lg);
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-underline-offset: var(--space-1);
  }
  @media (max-width: 62.49rem) {
    section {
      gap: 1.125rem 2.25rem;
      padding: 2.25rem 0;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    section {
      grid-template-columns: minmax(0, 1fr);
      padding: 2rem 0;
    }
    h2 {
      font-size: 1.625rem;
    }
    .text {
      font-size: 1.125rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h2 {
      font-size: 1.625rem;
    }
  }
</style>
