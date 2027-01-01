<!-- Xbox Game Pass achievements, with rarity in place of art. -->
<script lang="ts">
  import Chips from "../../lib/ui/Chips.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import type { GamePage } from "./page.ts";
  import TranslatedNote from "./TranslatedNote.svelte";
  let { game, preview = false }: { game: GamePage; preview?: boolean } = $props();
  const words = getWords(),
    w = words.gamePage,
    copy = pickGamePageWords(words.locale);
  const filters = Object.entries(w.filters).map(([value, label]) => ({ value, label }));
  const percent = new Intl.NumberFormat(words.locale, { style: "percent" });
  let selected = $state(["all"]);
  // One note for the whole list, since each line is short.
  let original = $state(false);
  const all = $derived(
    original ? game.achievements.map(row => (row.was ? { ...row, ...row.was, in: "en" } : row)) : game.achievements,
  );
  const rows = $derived(
    preview ? all.slice(0, 3) : all.filter(row => selected[0] === "all" || (selected[0] === "mine") === row.earned),
  );
</script>

{#if !preview}
  <Chips chips={filters} label={w.achievements} bind:value={selected} onpick={() => {}} />
{/if}
{#each rows as row, i (i)}
  <div class="award" class:earned={row.earned}>
    <!-- "New" stands for the percent of a game too new for one, but not on what they already have. -->
    <b>
      {#if row.percent === null}{#if row.earned}<Icon
            name="star"
            filled
          />{:else}{w.fresh}{/if}{:else if row.percent === "few"}<small>{copy.few}</small>{:else}{percent.format(
          row.percent / 100,
        )}<small>{w.have}</small>{/if}
    </b>
    <span>
      <strong>
        <span lang={row.in} dir={row.in ? "auto" : undefined}>{row.title ?? w.hidden}</span>
        {#if row.retired}<span class="retired">{copy.retired}</span>{/if}
      </strong>{#if row.description}<small lang={row.in} dir={row.in ? "auto" : undefined}>
          {row.description}
        </small>{/if}
    </span>
    {#if row.earned}<strong class="got"><Icon name="check" size="small" />{w.earned}</strong>{/if}
  </div>
{:else}
  <span>{!game.achievements.length ? w.none : selected[0] === "mine" ? w.noneEarned : w.done}</span>
{/each}
{#if rows.some(row => row.was)}<TranslatedNote bind:original />{/if}

<style>
  .award {
    display: grid;
    grid-template-columns: var(--target-big) 1fr auto;
    align-items: center;
    gap: var(--space-3);
    border-top: var(--line) solid var(--wash);
    padding-top: var(--space-3);
  }
  small {
    display: block;
    color: var(--pg-soft);
  }
  b {
    display: grid;
    text-align: center;
    place-content: center;
    background: var(--pg-bg);
    border-radius: var(--radius-field);
    aspect-ratio: 1;
    font-size: var(--text-lg);
  }
  b:not(:lang(en)) {
    font-size: var(--text-md);
  }
  b small {
    font-size: var(--text-xs);
  }
  .retired {
    display: inline-block;
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--pg-bg);
    color: var(--pg-soft);
    font-size: var(--text-xs);
    line-height: 1;
  }
  .earned b {
    background: var(--pg-main);
  }
  .earned b small {
    color: inherit;
  }
  .got {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }
  .award:not(:lang(en)) :is(.got, .retired) {
    overflow-wrap: break-word;
  }
  .earned > strong {
    font-size: var(--text-sm);
    color: var(--pg-accent);
  }
</style>
