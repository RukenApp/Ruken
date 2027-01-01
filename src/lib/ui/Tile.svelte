<!-- A solid felt-raised block on a page (components.md section 6): its own small top row (title, a link at the right),
     what it holds, and a bottom row of one button, left aligned, its arrow at the far right. A tile with two buttons
     at the foot (Write a review, All reviews) brings them as `actions`. Reference: Game Pass (one main action). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    link,
    onlink,
    more,
    onmore,
    children,
    actions,
  }: {
    title: string;
    link?: string;
    onlink?: () => void;
    /** The bottom button's words, such as "All 128 reviews". */
    more?: string;
    onmore?: () => void;
    children?: Snippet;
    actions?: Snippet;
  } = $props();
</script>

<section class="tile" data-state="rest">
  <header class="top">
    <h2>{title}</h2>
    {#if link}<button type="button" class="link" onclick={onlink}>{link}</button>{/if}
  </header>
  {#if children}<div class="body">{@render children()}</div>{/if}
  {#if actions || more}
    <footer class="bottom">
      {@render actions?.()}
      {#if more}<button type="button" class="more" onclick={onmore}>
          <span>{more}</span><Icon name="next" size="small" />
        </button>{/if}
    </footer>
  {/if}
</section>

<style>
  .tile {
    --field-bg: var(--felt);
    --row-bg: var(--pg-bg);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    align-content: start;
    min-width: 0;
    padding: var(--space-5);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
    color: var(--pg-text);
  }
  .top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-3);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  .link {
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--pg-accent);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    cursor: pointer;
  }
  .body {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    min-width: 0;
  }
  .body > :global(.rk-row) {
    margin-top: 0;
  }
  .bottom {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: var(--space-3);
    margin-top: auto;
    padding-top: var(--space-1);
  }
  .bottom:not(:lang(en)) {
    grid-auto-flow: row;
  }
  .more {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    min-height: var(--target);
    padding: 0 var(--space-4);
    border: var(--line) solid var(--wash);
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  @media (max-width: 30rem) {
    .tile {
      padding: var(--space-4);
    }
    .bottom {
      grid-auto-flow: row;
    }
  }
</style>
