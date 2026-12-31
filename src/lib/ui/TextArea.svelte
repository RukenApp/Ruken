<!-- Several lines to type in, with a counter (components.md section 5). The same states as TextField. -->
<script lang="ts">
  import { watchInputWay } from "../pad/input-way.ts";
  import FieldError from "./FieldError.svelte";
  import Hint from "./Hint.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    value = $bindable(""),
    placeholder,
    hint,
    error,
    most,
    rows = 4,
    disabled = false,
    focusNow = false,
    exact = false,
    oninput,
  }: {
    label: string;
    value?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    most?: number;
    rows?: number;
    disabled?: boolean;
    /** Puts the caret in it as it shows (a card that opens to write). */
    focusNow?: boolean;
    /** It takes something copied letter for letter, such as an address, so nothing corrects, underlines or suggests it. */
    exact?: boolean;
    oninput?: (value: string) => void;
  } = $props();

  const id = $props.id();
  let focused = $state(false);
  let box: HTMLTextAreaElement | undefined = $state();
  $effect(() => {
    if (focusNow) box?.focus();
  });
  const now = $derived(
    error
      ? "wrong"
      : most !== undefined && value.length >= most
        ? "full"
        : focused
          ? "typing"
          : value === ""
            ? "blank"
            : "filled",
  );
  watchInputWay();
</script>

<label class="field" data-state={now}>
  <span class="label">{label}</span>
  <textarea
    class="rk-field"
    bind:this={box}
    {id}
    class:wrong={error}
    bind:value
    {placeholder}
    {rows}
    {disabled}
    maxlength={most}
    spellcheck={exact ? false : undefined}
    autocorrect={exact ? "off" : undefined}
    autocapitalize={exact ? "off" : undefined}
    autocomplete={exact ? "off" : undefined}
    aria-invalid={error ? true : undefined}
    aria-describedby={error || hint ? `${id}-line` : undefined}
    onfocus={() => (focused = true)}
    onblur={() => (focused = false)}
    oninput={() => oninput?.(value)}></textarea>
  <span class="under">
    {#if error}<FieldError id="{id}-line" text={error} />{:else if hint}<Hint id="{id}-line" text={hint} />{/if}
    {#if most !== undefined}<span class="count" aria-hidden="true">{words.field.count(value.length, most)}</span>{/if}
  </span>
</label>

<style>
  .field {
    display: grid;
    gap: var(--space-2);
    width: 100%;
  }
  .label {
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  textarea {
    width: 100%;
    min-height: calc(var(--field-height) * 2);
    padding: var(--space-3) var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    font: var(--weight-text) var(--text-lg) / var(--line-text) var(--font-text);
    resize: vertical;
  }
  .wrong {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  .under {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .count {
    margin-left: auto;
    font: var(--weight-text) var(--text-xs) / 1 var(--font-text);
    color: var(--sage);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    textarea {
      font-size: var(--text-md);
    }
  }
</style>
