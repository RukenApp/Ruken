<!-- Xbox Game Pass's achievement note: one line at the top edge of a game. It takes no focus and no press, so the game's own
     controls under it still work. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import type { GameNote } from "./ports.ts";

  const STAYS_MS = 5000;
  let { note, stays = false, ongone }: {
    note?: GameNote;
    /** A story's note never leaves. */
    stays?: boolean; ongone: () => void;
  } = $props();
  const { locale } = getWords(), w = pickStoreWords(locale).note;
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  // Filled in after the empty line is on the page: a screen reader says only what changes in one it knows.
  let shown = $state.raw<GameNote>();
  const kind = $derived(!shown ? "hidden" : shown.kind === "owned" ? "owned" : shown.percent === null ? "new" : "achievement");
  $effect(() => {
    shown = note;
    if (!note || stays) return;
    const timer = setTimeout(ongone, STAYS_MS);
    return () => clearTimeout(timer);
  });
</script>

<div class="note" role="status" data-play-note="" data-state={kind}>
  {#if shown}
    {#key shown}
      <div class="line">
        {#if shown.kind === "owned"}
          <span class="big"><Icon name="check" /></span><strong>{w.bought(shown.name)}</strong>
        {:else}
          {@const have = shown.percent === null ? null : percent.format(shown.percent / 100)}
          <span class="big" aria-hidden="true">{have ?? w.fresh}</span>
          <span class="text"><small class="what">{w.achievement}</small><strong>{shown.title}</strong><small>{have ? w.have(have) : w.freshLine}</small></span>
        {/if}
      </div>
    {/key}
  {/if}
</div>

<style>
  .note { position: absolute; top: calc(env(safe-area-inset-top) + var(--space-3)); left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 8.75rem); pointer-events: none; }
  .line { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2); border-radius: var(--radius-small); background: var(--felt); color: var(--chalk); box-shadow: inset 0 0 0 var(--line) var(--felt-raised); animation: arrive var(--move-toast) var(--move-ease); }
  .big { flex: none; display: grid; place-items: center; min-width: 3.5rem; min-height: 2.75rem; padding: 0 var(--space-2); border-radius: var(--radius-chip); background: var(--felt-raised); color: var(--pay-light); font: var(--weight-text) var(--text-lg) / 1 var(--font-display); }
  .text { display: grid; min-width: 0; }
  strong { font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); overflow-wrap: anywhere; }
  small { font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text); color: var(--sage); }
  .what { font-size: var(--text-xs); font-weight: var(--weight-strong); color: var(--pay-light); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .note { left: 4rem; transform: none; max-width: calc(100% - 4.75rem); }
  }
  @keyframes arrive { from { opacity: 0; transform: translateY(calc(-1 * var(--space-3))); } }
</style>
