<!-- Linktree, studio.html#splitview: how a studio's money is shared, for anyone, and never how much. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../lib/words/moneypages/index.ts";
  import type { PublicSplit } from "./shares.ts";

  let {
    handle,
    split,
    extraPercent,
    paid = false,
    fans = false,
    pool,
  }: {
    pool?: number;
    handle: string;
    split: PublicSplit;
    /** The makers' part of an extra, in percent. The rest is Ruken's. */ extraPercent: number;
    /** Someone can be paid by now. */ paid?: boolean;
    /** Makers can bring members, and get a part of what those add. */ fans?: boolean;
  } = $props();
  const { locale } = getWords(),
    w = pickMoneyPageWords(locale).split,
    percents = new Intl.NumberFormat(locale, { style: "percent" });
  const shareOf = (value: number) => percents.format(value / 100);
  const sale = $derived([
    { name: split.studio, percent: extraPercent },
    { name: w.ruken, percent: 100 - extraPercent },
  ]);
</script>

{#snippet rows(shares: PublicSplit["shares"])}
  <ul>
    {#each shares as { name, percent }, at (at)}
      <li><span>{name ?? w.member}</span><strong>{shareOf(percent)}</strong></li>
    {/each}
  </ul>
{/snippet}

<section class="shared rk-solid" data-split data-state="ready">
  <div class="group">
    <h1>{w.title(split.studio)}</h1>
    <p>{split.friends ? w.lineFriends(split.studio, w.address(handle)) : w.line(w.address(handle))}</p>
    {#if !paid}<p class="hint">{w.today}</p>{/if}
  </div>
  <div class="panel">
    <h2>{w.extra}</h2>
    {@render rows(sale)}
    <p class="hint">{w.fees}</p>
  </div>
  <div class="panel">
    <h2>{w.play}</h2>
    <p class="hint">{w.playLine}</p>
    {#if fans}<p class="hint">{w.fan}</p>{/if}
  </div>
  <div class="panel" data-inside>
    <h2>{w.inside(split.studio)}</h2>
    {#if pool}<p>{w.pool(shareOf(pool))}</p>{/if}
    {@render rows(split.shares)}
  </div>
</section>

<style>
  .shared {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    width: min(100%, var(--card-width-sideways));
    margin: 0 auto;
    padding: var(--space-5) var(--space-3) var(--target);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
  .group,
  .panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
  }
  .panel {
    gap: var(--space-3);
    padding: var(--space-5);
    background: var(--felt-raised);
    border-radius: var(--radius-tile);
  }
  h1,
  h2,
  p,
  ul {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  h2 {
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  ul {
    display: grid;
    gap: var(--space-3);
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-4);
  }
  li + li {
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-3);
  }
  strong {
    font-variant-numeric: tabular-nums;
  }
  .hint {
    color: var(--sage);
  }
</style>
