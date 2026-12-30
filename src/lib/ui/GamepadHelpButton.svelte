<!-- A small gamepad with a "?" in the top row (components.md section 8), shown only while a gamepad is in use (the pad
     layer sets `data-pad="on"` on <html>). It asks for the GamepadHelpCard, as the gamepad's middle button does. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { PAD_HELP } from "../pad/pad-focus.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let { overClip = false }: { overClip?: boolean } = $props();
</script>

<button
  class="padq"
  class:rk-glass={overClip}
  type="button"
  aria-label={words.pad.help}
  data-state="rest"
  onclick={() => dispatchEvent(new CustomEvent(PAD_HELP))}
>
  <Icon name="pad" /><b aria-hidden="true">?</b>
</button>

<style>
  .padq {
    display: none;
    position: relative;
    place-items: center;
    flex: none;
    width: var(--target);
    height: var(--target);
    border: 0;
    border-radius: var(--radius-round);
    color: var(--chalk);
    cursor: pointer;
  }
  .padq:not(.rk-glass) {
    background: var(--felt-raised);
  }
  :global(html[data-pad="on"]) .padq {
    display: grid;
  }
  b {
    position: absolute;
    right: calc(var(--space-1) * -1);
    top: calc(var(--space-1) * -1);
    min-width: var(--pad-badge);
    height: var(--pad-badge);
    border-radius: var(--radius-chip);
    background: var(--chalk);
    color: var(--felt-deep);
    font: var(--weight-strong) var(--text-xs) / var(--pad-badge) var(--font-text);
    text-align: center;
  }
</style>
