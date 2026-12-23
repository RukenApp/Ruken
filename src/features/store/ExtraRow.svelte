<!-- One thing in a game's store: its picture, what it is, what it costs and one button. Reference: Xbox Game Pass's add-ons. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { ShownRow } from "./rows.ts";

  let { row, lead = false, page = false, onbuy, children }: {
    row: ShownRow;
    /** The season pass at the top: the one blue button, and on the store page a big picture. */
    lead?: boolean;
    /** On the store page each row is a card of its own. */
    page?: boolean;
    onbuy?: (code: string) => void;
    children?: Snippet;
  } = $props();
  const id = $derived("extra-" + row.id);
</script>

<article class="extra" class:page class:big={lead && page} data-extra={row.state} aria-labelledby={id}>
  <div class="art">{#if row.picture}<img src={row.picture} alt="" loading="lazy" />{:else}<Icon name="bag" size="big" />{/if}</div>
  <div class="words">
    {#if row.kicker}<small>{row.kicker}</small>{/if}
    <b {id}>{row.name}</b>
    <p class="says">{row.says}</p>
    {#if row.note}<p>{row.note}</p>{/if}
    {@render children?.()}
  </div>
  {#if row.action}
    <div class="act">
      {#if row.state === "buy"}
        <Button wide variant={lead ? "main" : "quiet"} aria-describedby={id} onclick={() => onbuy?.(row.code)}>{row.action}</Button>
      {:else}<strong>{#if row.owned}<Icon name="check" size="small" />{/if}{row.action}</strong>{/if}
    </div>
  {/if}
</article>

<style>
  .extra { display: grid; grid-template-columns: 6rem minmax(0, 1fr); gap: var(--space-3); align-content: start; min-width: 0; color: var(--pg-text); }
  .page { padding: var(--space-4); border-radius: var(--radius-tile); background: var(--pg-card); }
  .art { display: grid; place-items: center; align-self: start; aspect-ratio: 1; overflow: hidden; border-radius: var(--radius-field); background: var(--pg-bg); color: var(--pg-soft); }
  img { width: 100%; height: 100%; object-fit: cover; }
  .words { display: grid; gap: var(--space-1); align-content: start; min-width: 0; }
  small, p { color: var(--pg-soft); font-size: var(--text-sm); }
  p { margin: 0; }
  .says { color: var(--pg-text); }
  b { font-weight: var(--weight-strong); line-height: var(--line-tight); }
  .act { grid-column: 1 / -1; align-self: end; min-width: 0; }
  /* A long name has to fit in its button, so the button grows. */
  .act :global(.button) { padding-block: var(--space-2); line-height: var(--line-tight); }
  .act :global(.button.quiet) { background: var(--pg-bg); color: var(--pg-text); }
  strong { display: flex; align-items: center; gap: var(--space-2); min-height: var(--target-small); font-weight: var(--weight-strong); }
  .big { grid-template-columns: minmax(0, 1fr); }
  .big .art { aspect-ratio: 16 / 9; }
  .big b { font: var(--pg-title-weight) var(--title-sm) / var(--line-tight) var(--pg-font); }
  @media (min-width: 43rem) {
    .big { grid-template: auto 1fr / minmax(0, 5fr) minmax(0, 7fr); column-gap: var(--space-5); }
    .big .art { grid-row: 1 / span 2; }
    .big .act { grid-column: 2; }
  }
</style>
