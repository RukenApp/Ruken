<!-- On cards only (components.md section 8): Choose, Close and Move, each with its button drawn by where it sits on a
     pad, never by a letter, since pads print different letters (owner 2026-12-05 19:48 UTC). It shows only while a pad
     is in use; there is no always-on hint bar on pages (owner 2026-12-06 00:22 UTC). -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();

  let { close = true }: { close?: boolean } = $props();
</script>

<p class="hints" aria-label={words.pad.hints} data-state="on">
  <span>
    <svg class="key" viewBox="0 0 32 32" aria-hidden="true">
      <circle class="off" cx="16" cy="6.5" r="4.3" /><circle class="lit" cx="16" cy="25.5" r="5.6" /><circle
        class="off"
        cx="6.5"
        cy="16"
        r="4.3"
      /><circle class="off" cx="25.5" cy="16" r="4.3" />
    </svg>{words.pad.choose}
  </span>
  {#if close}<span>
      <svg class="key" viewBox="0 0 32 32" aria-hidden="true">
        <circle class="off" cx="16" cy="6.5" r="4.3" /><circle class="off" cx="16" cy="25.5" r="4.3" /><circle
          class="off"
          cx="6.5"
          cy="16"
          r="4.3"
        /><circle class="lit" cx="25.5" cy="16" r="5.6" />
      </svg>{words.pad.close}
    </span>{/if}
  <span>
    <svg class="key" viewBox="0 0 32 32" aria-hidden="true">
      <path class="cross" d="M12 2.5h8v9.5h9.5v8H20v9.5h-8V20H2.5v-8H12z" /><path
        class="lit"
        d="M12 2.5h8V12h-8zM12 20h8v9.5h-8z"
      /><path class="arrow" d="M16 5.5l2.6 3.6h-5.2zM16 26.5l2.6-3.6h-5.2z" />
    </svg>{words.pad.move}
  </span>
</p>

<style>
  .hints {
    display: none;
    justify-content: center;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    width: max-content;
    max-width: 100%;
    margin: 0 auto;
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-xs) / 1 var(--font-text);
  }
  :global(html[data-pad="on"]) .hints {
    display: flex;
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .key {
    width: var(--hint-key);
    height: var(--hint-key);
  }
  .lit {
    fill: var(--chalk);
  }
  .off {
    fill: none;
    stroke: var(--chalk);
    stroke-opacity: 0.55;
    stroke-width: 1.6;
  }
  .cross {
    fill: var(--chalk);
    fill-opacity: 0.22;
    stroke: var(--chalk);
    stroke-opacity: 0.5;
    stroke-width: 1.3;
    stroke-linejoin: round;
  }
  .arrow {
    fill: var(--felt-deep);
  }
</style>
