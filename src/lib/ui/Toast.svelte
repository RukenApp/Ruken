<!-- One line that says what just happened (components.md section 2), with Undo when it can be undone, or Try again when
     it failed. Felt fill with a raised edge, never black or white (owner 2026-12-06 14:34 UTC). It leaves by itself
     after the toast's stay unless `stays` is set (stories set it, so nothing waits on a clock). It sits at the bottom,
     or at the top when a card or a keyboard holds the bottom. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { cssTimeMs } from "./css-time.ts";
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    message,
    kind = "plain",
    stays = false,
    place = "bottom",
    by,
    onundo,
    onretry,
    ongone,
  }: {
    message: string;
    /** `note` says what wasn't done when there is nothing to try again: no tick and no button. */
    kind?: "plain" | "note" | "undo" | "failed";
    stays?: boolean;
    /** At the bottom, unless a card or a keyboard holds the bottom (components.md section 10). */
    place?: "bottom" | "top";
    /** The studio they did it as: its photo stands where the tick is. */ by?: {
      name: string;
      photo: string | null;
    } | null;
    onundo?: () => void;
    onretry?: () => void;
    ongone?: () => void;
  } = $props();

  let shown = $state(true);

  onMount(() => {
    if (stays) return;
    const stay = cssTimeMs(getComputedStyle(document.documentElement).getPropertyValue("--toast-stay"));
    const timer = setTimeout(() => {
      shown = false;
      ongone?.();
    }, stay);
    return () => clearTimeout(timer);
  });
</script>

{#if shown}
  <div
    class="toast {place}"
    class:bad={kind === "failed"}
    role="status"
    aria-label={words.toast.label}
    data-state={kind}
  >
    {#if by && kind === "plain"}<span class="by" aria-hidden="true">
        <Face size="small" name={by.name} src={by.photo ?? undefined} />
      </span>
    {:else if kind === "plain" || kind === "undo"}<Icon name="check" size="small" />{/if}
    <span class="line">{message}</span>
    {#if kind === "undo"}
      <button type="button" onclick={onundo}><Icon name="restart" size="small" />{words.common.undo}</button>
    {:else if kind === "failed"}
      <button type="button" onclick={onretry}>{words.common.tryAgain}</button>
    {/if}
  </div>
{/if}

<style>
  .toast {
    position: fixed;
    z-index: var(--layer-toast);
    left: 50%;
    bottom: var(--toast-bottom);
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: max-content;
    max-width: calc(100% - var(--space-6));
    min-height: var(--target);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-5);
    border-radius: var(--radius-small);
    background: var(--felt);
    color: var(--chalk);
    box-shadow: inset 0 0 0 var(--line) var(--toast-edge);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-wrap: balance;
    animation: rk-arrive var(--move-toast) var(--move-ease);
  }
  .top {
    top: var(--toast-top);
    bottom: auto;
  }
  .toast > :global(.icon) {
    color: var(--pay-light);
  }
  .by {
    display: grid;
    margin-left: calc(-1 * var(--space-2));
  }
  .line {
    flex: 1 1 auto;
  }
  /* Other languages' words are longer: the button goes under a line it leaves no room for. */
  .toast:not(:lang(en)):has(button) {
    flex-wrap: wrap;
    justify-content: end;
  }
  .toast:not(:lang(en)) .line {
    flex-basis: 9rem;
    overflow-wrap: break-word;
  }
  .bad .line {
    color: var(--coral);
  }
  button {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--pay-light);
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
    font: inherit;
    white-space: nowrap;
    cursor: pointer;
  }
  .toast:not(:has(button)) {
    padding-right: var(--space-5);
  }
</style>
