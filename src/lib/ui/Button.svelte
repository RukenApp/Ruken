<!-- The one button (components.md section 4). Main is solid blue on a page and glass blue over a clip; quiet is raised
     felt; plain is words only; link is a link's look; danger is red; remove is pink words. Busy shows the spinner and
     its "-ing" word, failed says Try again. Reference: Game Pass (one big obvious main action). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  type Variant = "main" | "quiet" | "plain" | "link" | "danger" | "remove";
  type State = "rest" | "busy" | "failed" | "disabled";

  let {
    variant = "main",
    state = "rest",
    busyWord = words.common.sending,
    overClip = false,
    wide = false,
    shown,
    onclick,
    children,
    ...rest
  }: {
    variant?: Variant;
    state?: State;
    busyWord?: string;
    overClip?: boolean;
    wide?: boolean;
    /** For the catalogue: draws the pressed look or the focus ring without a press. */
    shown?: "pressed" | "focus";
    onclick?: (event: MouseEvent) => void;
    children: Snippet;
    [key: string]: unknown;
  } = $props();

  const off = $derived(state === "busy" || state === "disabled");
</script>

<button
  class="button {variant}"
  class:rk-glass-pay={overClip && variant === "main"}
  class:rk-glass={overClip && variant !== "main"}
  class:pressed={shown === "pressed"}
  class:ring={shown === "focus"}
  class:wide
  type="button"
  data-state={shown ?? state}
  disabled={state === "disabled"}
  aria-disabled={off}
  aria-busy={state === "busy"}
  onclick={event => {
    if (!off) onclick?.(event);
  }}
  {...rest}
>
  {#if state === "busy"}
    <Spinner />{busyWord}
  {:else if state === "failed"}
    {words.common.tryAgain}
  {:else}
    {@render children()}
  {/if}
</button>

<style>
  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    min-height: var(--target);
    padding: 0 var(--space-6);
    border: 0;
    border-radius: var(--radius-button);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
    color: var(--chalk);
    text-decoration: none;
    cursor: pointer;
    transition:
      transform var(--move-press) var(--move-ease),
      background var(--move-quick);
  }
  /* Other languages' words are longer: a button never breaks one in half, and gives them more of itself on a small phone. */
  .button:where(:not(:lang(en))) {
    overflow-wrap: break-word;
  }
  @media (max-width: 25rem) {
    .button:where(:not(:lang(en))) {
      padding-inline: var(--space-4);
    }
  }
  .button:active:not([aria-disabled="true"]) {
    transform: scale(var(--press-scale));
  }
  .wide {
    width: 100%;
  }
  .main:not(.rk-glass-pay) {
    background: var(--pay);
  }
  .quiet:not(.rk-glass) {
    background: var(--felt-raised);
  }
  .plain {
    background: none;
    padding: 0 var(--space-4);
  }
  .link {
    background: none;
    padding: 0 var(--space-2);
    color: var(--pay-light);
    text-decoration: underline;
    text-underline-offset: var(--space-1);
    min-height: var(--target-small);
  }
  .danger {
    background: var(--pip);
  }
  .remove {
    background: none;
    padding: 0 var(--space-4);
    color: var(--coral);
  }
  .button.pressed {
    transform: scale(var(--press-scale));
  }
  .button.ring {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
    box-shadow: 0 0 0 calc(var(--ring-width) * 3) var(--ring-glow);
  }
  [data-state="disabled"] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  [data-state="busy"] {
    cursor: progress;
  }
  [data-state="failed"] {
    box-shadow: inset 0 0 0 var(--line) var(--coral);
  }
</style>
