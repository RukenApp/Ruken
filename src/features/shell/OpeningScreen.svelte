<!-- Game Pass opening screen. Both states ship in the HTML so retry works even if hydration never starts.
     It is for opening Ruken: from one of Ruken's pages to the next, app.html says `data-inside`, and only the retry shows. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import Wordmark from "../../lib/ui/Wordmark.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

  const words = getWords();
  let {
    state,
    beta,
    onretry,
  }: {
    /** "Private beta", while Ruken is invite only. */ beta?: string | null;
    state?: "opening" | "failed";
    onretry?: () => void;
  } = $props();
</script>

<section
  class="opening rk-solid"
  data-opening={WAIT_BUDGET_MS}
  data-state={state ?? "opening"}
  aria-label={words.opening.label}
>
  {#if state !== "failed"}
    <div class="mark">
      <div class="name">
        <Wordmark />{#if beta}<b>{beta}</b>{/if}
      </div>
      <div class="progress" class:filling={!state} style:--budget="{WAIT_BUDGET_MS}ms">
        <ProgressBar value={state ? 0.62 : 0} label={words.opening.label} />
      </div>
    </div>
  {/if}
  {#if state !== "opening"}
    <div class="failed" role="alert">
      <h1>{words.opening.failed}</h1>
      <p>{words.opening.retry}</p>
      <Button wide data-pad-first="" onclick={onretry}>{words.common.tryAgain}</Button>
    </div>
  {/if}
</section>

<style>
  .opening {
    position: fixed;
    inset: 0;
    z-index: var(--layer-toast);
    display: grid;
    place-items: center;
    background: var(--felt);
    overflow: auto;
  }
  :global(:root[data-inside]) .opening[data-state="opening"] {
    display: none;
  }
  .mark {
    display: grid;
    justify-items: center;
    gap: var(--space-7);
  }
  .mark :global(.wordmark) {
    font-size: var(--opening-mark);
  }
  .name {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
  }
  b {
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-chip);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .progress {
    width: min(var(--opening-bar), 60vw);
  }
  .filling :global(.fill) {
    animation: fill var(--budget) ease-out forwards;
  }
  @keyframes fill {
    to {
      inline-size: 100%;
    }
  }
  .failed {
    display: grid;
    width: min(var(--card-width-upright), 100% - var(--space-6));
    padding: var(--space-6);
    gap: var(--space-4);
    background: var(--felt-raised);
    border-radius: var(--radius-card);
  }
  h1,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  p {
    font-size: var(--text-md);
  }
  [data-state="opening"] .failed,
  [data-state="failed"] .mark {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .failed {
      padding: var(--space-5) var(--space-4);
      gap: var(--space-3);
    }
    h1 {
      font-size: var(--text-xl);
    }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .failed {
      width: min(var(--card-width-sideways), 100% - var(--space-5));
      padding: var(--space-4) var(--space-5);
      gap: var(--space-2);
    }
    h1 {
      font-size: var(--title-sm);
    }
  }
  @media (scripting: none) {
    .opening {
      display: none;
    }
  }
</style>
