<!-- Game Pass opening screen, drawn whole only as someone opens one of Ruken's own apps. In a browser, and from one page to the next
     (app.html says `data-inside`), the page the server drew is there to read already, so all that shows over it is a thin line along
     the top, until it can be pressed or has failed. Both states ship in the HTML so retry works even if hydration never starts. -->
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
  class:live={!state}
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
      <p class="title">{words.opening.failed}</p>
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
  p {
    margin: 0;
    font-size: var(--text-md);
  }
  .title {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  [data-state="opening"] .failed,
  [data-state="failed"] .mark {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .failed {
      padding: var(--space-5) var(--space-4);
      gap: var(--space-3);
    }
    .title {
      font-size: var(--text-xl);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .failed {
      width: min(var(--card-width-sideways), 100% - var(--space-5));
      padding: var(--space-4) var(--space-5);
      gap: var(--space-2);
    }
    .title {
      font-size: var(--title-sm);
    }
  }
  :global(html:is([data-inside], :not([data-app]))) .live[data-state="opening"] {
    inset: 0 0 auto;
    display: block;
    justify-items: normal;
    background: none;
    pointer-events: none;
  }
  :global(html:is([data-inside], :not([data-app]))) .live[data-state="opening"] .mark {
    display: block;
    justify-items: normal;
  }
  :global(html:is([data-inside], :not([data-app]))) .live[data-state="opening"] .name {
    display: none;
  }
  :global(html:is([data-inside], :not([data-app]))) .live[data-state="opening"] .progress {
    width: 100%;
    margin-top: var(--window-top);
  }
  :global(html:is([data-inside], :not([data-app]))) .live[data-state="opening"] :global(.bar) {
    height: var(--space-1);
    border-radius: var(--radius-none);
    background: none;
  }
  @media (scripting: none) {
    .opening {
      display: none;
    }
  }
</style>
