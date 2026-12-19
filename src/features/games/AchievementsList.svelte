<!-- Xbox Game Pass achievements, with rarity in place of art. -->
<script lang="ts">
  import Chips from "../../lib/ui/Chips.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { GamePage } from "./page.ts";
  let { game, preview = false }: { game: GamePage; preview?: boolean } = $props();
  const words = getWords(), w = words.gamePage;
  const filters = Object.entries(w.filters).map(([value, label]) => ({ value, label }));
  const percent = new Intl.NumberFormat(words.locale, { style: "percent" });
  let selected = $state(["all"]);
  const rows = $derived(preview ? game.achievements.slice(0, 3) :
    game.achievements.filter(row => selected[0] === "all" || (selected[0] === "mine") === row.earned));
</script>
{#if !preview}
  <Chips chips={filters} label={w.achievements} bind:value={selected} onpick={() => {}} />
{/if}
{#each rows as row, i (i)}
  <div class="award" class:earned={row.earned}>
    <b>{#if row.percent === null}{w.fresh}{:else}{percent.format(row.percent / 100)}<small>{w.have}</small>{/if}</b>
    <span><strong>{row.title ?? w.hidden}</strong>{#if row.description}<small>{row.description}</small>{/if}</span>
    {#if row.earned}<strong>{w.earned}</strong>{/if}
  </div>
{:else}
  <span>{!game.achievements.length ? w.none : selected[0] === "mine" ? w.noneEarned : w.done}</span>
{/each}
<style>
  .award { display: grid; grid-template-columns: var(--target-big) 1fr auto; align-items: center; gap: var(--space-3); border-top: var(--line) solid var(--wash); padding-top: var(--space-3); }
  small { display: block; color: var(--pg-soft); }
  b { display: grid; text-align: center; align-content: center; background: var(--pg-bg); border-radius: var(--radius-field); aspect-ratio: 1; font-size: var(--text-lg); }
  b small { font-size: var(--text-xs); }
  .earned b { background: var(--pg-main); }
  .earned b small { color: inherit; }
  .earned > strong { font-size: var(--text-sm); color: var(--pg-accent); }
</style>
