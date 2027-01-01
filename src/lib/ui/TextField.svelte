<!-- One line to type in (components.md section 5): a label above, an optional counter and Clear, and the line under it,
     coral when wrong. States: blank, typing, filled, wrong, full. Its colours are `.rk-field`'s, in tokens.css. -->
<script lang="ts">
  import { watchInputWay } from "../pad/input-way.ts";
  import Icon from "./Icon.svelte";
  import FieldError from "./FieldError.svelte";
  import Hint from "./Hint.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    name,
    value = $bindable(""),
    placeholder,
    hint,
    error,
    labelAloud = false,
    most,
    clear = false,
    type = "text",
    autocomplete,
    inputmode,
    disabled = false,
    focusNow = false,
    oninput,
  }: {
    label: string;
    name?: string;
    value?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    /** The label is only read aloud: something right above the box says it already. */
    labelAloud?: boolean;
    most?: number;
    clear?: boolean;
    type?: "text" | "email" | "url";
    autocomplete?: HTMLInputElement["autocomplete"];
    inputmode?: "none" | "search" | "text" | "email" | "tel" | "url" | "numeric" | "decimal";
    disabled?: boolean;
    /** Puts the caret in the field as it shows: the first field of a card, and the catalogue's typing story. */
    focusNow?: boolean;
    oninput?: (value: string) => void;
  } = $props();

  const id = $props.id();
  let focused = $state(false);
  let input: HTMLInputElement | undefined = $state();
  $effect(() => {
    if (focusNow) input?.focus();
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
  <span class="label" class:aloud={labelAloud}>{label}</span>
  <span class="box rk-field" class:wrong={error}>
    <input
      bind:this={input}
      {id}
      {name}
      {type}
      bind:value
      {placeholder}
      {autocomplete}
      {inputmode}
      {disabled}
      maxlength={most}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || hint ? `${id}-line` : undefined}
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      oninput={() => oninput?.(value)}
    />
    {#if clear && value !== ""}
      <button
        class="clear"
        type="button"
        aria-label={words.field.clear}
        onclick={() => {
          value = "";
          oninput?.(value);
        }}
      >
        <Icon name="close" size="small" />
      </button>
    {/if}
  </span>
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
  .aloud {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
  }
  .box {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--field-height);
    padding: 0 var(--space-2) 0 var(--space-4);
    border-radius: var(--radius-field);
  }
  .wrong {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  input {
    flex: 1;
    width: 0;
    min-width: 0;
    min-height: var(--target-small);
    border: 0;
    background: none;
    color: inherit;
    font: var(--weight-text) var(--text-lg) / 1 var(--font-text);
  }
  .clear {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target-small);
    height: var(--target-small);
    border: 0;
    border-radius: var(--radius-round);
    background: none;
    color: var(--field-quiet, var(--pg-soft));
    cursor: pointer;
  }
  .under {
    display: flex;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .under:empty {
    display: none;
  }
  .count {
    margin-left: auto;
    font: var(--weight-text) var(--text-xs) / 1 var(--font-text);
    color: var(--sage);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .box {
      min-height: var(--field-height-phone);
    }
    input {
      font-size: var(--text-md);
    }
  }
</style>
