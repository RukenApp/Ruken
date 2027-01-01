<!-- One thing in a game's store: its picture, what it is, what it costs and one button. Reference: Xbox Game Pass's add-ons. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { ShownRow } from "./rows.ts";

  let {
    row,
    lead = false,
    page = false,
    onbuy,
    children,
  }: {
    row: ShownRow;
    /** The season pass at the top, with the one blue button. */
    lead?: boolean;
    /** On the store page the pass has a big picture, and an extra is a line of a list. On the tile an extra is a card. */
    page?: boolean;
    onbuy?: (code: string) => void;
    children?: Snippet;
  } = $props();
  const id = $derived("extra-" + row.id);
</script>

<article
  class={["extra", lead ? (page ? "big" : "strip") : page ? "line" : "card"]}
  data-extra={row.state}
  aria-labelledby={id}
>
  <div class="art">
    {#if row.picture}<img src={row.picture} alt="" loading="lazy" />{:else}<Icon name="bag" size="big" />{/if}
  </div>
  <div class="words">
    {#if row.kicker}<small>{row.kicker}</small>{/if}
    <b {id} lang={row.in} dir={row.in ? "auto" : undefined}>{row.name}</b>
    <p class="says" lang={row.in} dir={row.in ? "auto" : undefined}>{row.says}</p>
    {#if row.note}<p>{row.note}</p>{/if}
    {@render children?.()}
  </div>
  {#if row.action}
    <div class="act">
      {#if row.state === "buy"}
        <Button wide={lead} variant={lead ? "main" : "quiet"} aria-describedby={id} onclick={() => onbuy?.(row.code)}>
          {row.action}
        </Button>
      {:else}<strong>
          {#if row.owned}<Icon name="check" size="small" />{/if}{row.action}
        </strong>{/if}
    </div>
  {/if}
</article>

<style>
  .extra {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr);
    gap: var(--space-3);
    align-content: start;
    min-width: 0;
    color: var(--pg-text);
  }
  .art {
    display: grid;
    place-items: center;
    align-self: start;
    aspect-ratio: 2 / 1;
    overflow: hidden;
    border-radius: var(--radius-field);
    background: var(--pg-bg);
    color: var(--pg-soft);
  }
  :is(.big, .line) .art {
    aspect-ratio: 16 / 9;
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .words {
    display: grid;
    gap: var(--space-1);
    align-content: start;
    min-width: 0;
  }
  small,
  p {
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  p {
    margin: 0;
  }
  .says {
    color: var(--pg-text);
  }
  b {
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  .act {
    grid-column: 2;
    justify-self: start;
    min-width: 0;
  }
  /* A long name has to fit in its button, so the button grows. */
  .act :global(.button) {
    padding-block: var(--space-2);
    line-height: var(--line-tight);
  }
  .act :global(.button.quiet) {
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  strong {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    font-weight: var(--weight-strong);
  }
  .big,
  .strip {
    grid-template-columns: minmax(0, 1fr);
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  .strip {
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--pg-bg);
  }
  .strip .art {
    background: var(--pg-card);
  }
  :is(.big, .strip) .act {
    grid-column: 1;
    justify-self: stretch;
  }
  :is(.big, .strip) b {
    font: var(--pg-title-weight) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    :is(.big, .strip) .act :global(.button) {
      padding-inline: var(--space-3);
    }
  }
  @media (min-width: 37.5625rem), (min-width: 30rem) and (orientation: landscape) {
    .card {
      grid-template: auto 1fr auto / minmax(0, 1fr);
    }
    .card .act {
      grid-column: 1;
    }
    :is(.line, .strip) {
      grid-template-columns: 9.5rem minmax(0, 1fr) fit-content(40%);
      align-items: center;
    }
    :is(.line, .strip) .act {
      grid-column: 3;
    }
  }
  @media (min-width: 37.5625rem) and (orientation: portrait) {
    .strip {
      grid-template-columns: 9.5rem minmax(0, 1fr);
    }
    .strip .act {
      grid-column: 1 / -1;
    }
  }
  /* Only a phone on its side has no room for the picture above the words. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .big {
      grid-template: auto 1fr / 34% minmax(0, 1fr);
      column-gap: var(--space-5);
    }
    .big .art {
      grid-row: 1 / span 2;
    }
    .big .act {
      grid-column: 2;
    }
  }
</style>
