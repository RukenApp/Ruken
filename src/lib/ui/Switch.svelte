<!-- On or off, with a title and a line (components.md section 4). A switch saves at once through the Command machine:
     while it saves it shows Saving, and when it didn't save it goes back and says so. The cookie notice puts it in every
     page's first load, so it is the browser's own button. -->
<script lang="ts">
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    checked = $bindable(),
    title,
    line,
    state = "rest",
    onchange,
  }: {
    checked: boolean;
    title: string;
    line?: string;
    state?: "rest" | "saving" | "failed" | "locked";
    onchange?: (on: boolean) => void;
  } = $props();

  function press() {
    // A page may hold the switch where it is until the person says yes, so `checked` can't be read back.
    const on = !checked;
    checked = on;
    onchange?.(on);
  }
</script>

<!-- The block's root says on, off, saving or failed; inside it the whole row is the one control: its title and line
     press it too, as the mockups draw it. -->
<div class="rk-switch" data-state={state === "rest" ? (checked ? "on" : "off") : state}>
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={state === "saving" || state === "locked"}
    onclick={press}
  >
    <span class="words">
      <b>{title}</b>
      {#if state === "failed"}<small class="bad">{words.common.didntSave}</small>{:else if line}<small>
          {line}
        </small>{/if}
    </span>
    {#if state === "saving"}<Spinner />{/if}
    <span class="track" aria-hidden="true"><span class="thumb"></span></span>
  </button>
</div>

<style>
  button {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-big);
    padding: var(--space-2) 0;
    border: 0;
    background: none;
    color: var(--chalk);
    text-align: left;
    cursor: pointer;
    font: inherit;
  }
  button:disabled {
    cursor: progress;
  }
  .words {
    flex: 1 1 7rem;
    display: grid;
    gap: var(--space-1);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  small {
    font-weight: var(--weight-text);
    color: var(--sage);
  }
  .bad {
    color: var(--wrong);
  }
  .track {
    position: relative;
    flex: none;
    width: var(--target);
    height: calc(var(--target) * 0.58);
    border-radius: var(--radius-button);
    background: var(--switch-off);
    transition: background-color var(--move-quick);
  }
  [aria-checked="true"] .track {
    background: var(--pay);
  }
  .thumb {
    position: absolute;
    top: 12%;
    left: 7%;
    height: 76%;
    aspect-ratio: 1;
    border-radius: var(--radius-round);
    corner-shape: var(--corner-round);
    background: var(--chalk);
    transition: left var(--move-quick) var(--move-ease);
  }
  [aria-checked="true"] .thumb {
    left: 49%;
  }
  /* With the device's own high contrast colours on and off would look the same, so the switch keeps Ruken's. */
  @media (forced-colors: active) {
    .track {
      forced-color-adjust: none;
      outline: var(--line) solid ButtonText;
    }
  }
</style>
