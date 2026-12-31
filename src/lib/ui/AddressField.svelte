<!-- A page address (components.md section 5): `ruken.io/@` then the name (owner 2026-12-12 06:59 UTC), with three free
     names to tap when the typed one is taken. States: free, taken, letters numbers and dots only, picked a suggestion.
     The page checks the name and passes `taken` and the suggestions. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { watchInputWay } from "../pad/input-way.ts";
  import Icon from "./Icon.svelte";
  import FieldError from "./FieldError.svelte";
  import Hint from "./Hint.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    value = $bindable(""),
    taken = false,
    checked = true,
    suggestions = [],
    hint,
    picked = false,
    oninput,
  }: {
    label: string;
    value?: string;
    taken?: boolean;
    checked?: boolean;
    suggestions?: string[];
    hint?: string;
    /** Starts as a suggestion already tapped (a page coming back to it). */
    picked?: boolean;
    oninput?: (value: string) => void;
  } = $props();

  const id = $props.id();
  let pickedOne = $state(untrack(() => picked));
  const badLetters = $derived(/[^a-z0-9.]/i.test(value));
  const line = $derived(badLetters ? words.field.addressLetters : taken ? words.field.addressTaken : undefined);
  const now = $derived(
    badLetters
      ? "letters"
      : taken
        ? "taken"
        : value === ""
          ? "blank"
          : !checked
            ? "checking"
            : pickedOne
              ? "picked"
              : "free",
  );
  const pick = (name: string) => {
    value = name;
    pickedOne = true;
    oninput?.(value);
  };
  watchInputWay();
</script>

<div class="field" data-state={now}>
  <label class="label" for={id}>{label}</label>
  <span class="box rk-field" class:wrong={line}>
    <span class="start" aria-hidden="true">{words.field.addressStart}</span>
    <input
      {id}
      bind:value
      autocomplete="username"
      autocapitalize="none"
      spellcheck="false"
      aria-invalid={line ? true : undefined}
      aria-describedby={line || hint || now === "free" ? `${id}-line` : undefined}
      oninput={event => {
        pickedOne = false;
        oninput?.(event.currentTarget.value);
      }}
    />
    {#if now === "free" || now === "picked"}<span class="free">
        <Icon name="check" size="small" />{words.field.free}
      </span>{/if}
  </span>
  {#if line}<FieldError id="{id}-line" text={line} />{:else if hint}<Hint id="{id}-line" text={hint} />{/if}
  {#if taken && suggestions.length > 0}
    <div class="tries" role="group" aria-label={words.field.tryOne}>
      {#each suggestions.slice(0, 3) as name (name)}
        <button class="try" type="button" onclick={() => pick(name)}>@{name}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .field {
    display: grid;
    gap: var(--space-2);
    width: 100%;
  }
  .label {
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .box {
    display: flex;
    align-items: center;
    min-height: var(--field-height);
    padding: 0 var(--space-3) 0 var(--space-4);
    border-radius: var(--radius-field);
    font: var(--weight-text) var(--text-lg) / 1 var(--font-text);
  }
  .wrong {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  .start {
    flex: none;
    color: var(--field-quiet, var(--pg-soft));
  }
  input {
    flex: 1;
    width: 0;
    min-width: 0;
    min-height: var(--target-small);
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
  }
  .free {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    flex: none;
    color: inherit;
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
  }
  .tries {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .try {
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-chip);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .box {
      min-height: var(--field-height-phone);
      font-size: var(--text-md);
    }
  }
</style>
