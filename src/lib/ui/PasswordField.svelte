<!-- A password box with Show and Hide (components.md section 5). States: blank, typed, too short, wrong, and locked
     after too many tries; the page passes the words for short and wrong. -->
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
    locked = false,
    fresh = false,
  }: {
    label: string;
    value?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    locked?: boolean;
    fresh?: boolean;
  } = $props();

  const id = $props.id();
  let shown = $state(false);
  const line = $derived(error ?? (locked ? words.field.locked : undefined));
  // A new password the page turns down is too short (its only rule); a password for signing in it turns down is wrong.
  const now = $derived(locked ? "locked" : error ? (fresh ? "too-short" : "wrong") : value === "" ? "blank" : "typed");
  watchInputWay();
</script>

<label class="field" data-state={now}>
  <span class="label">{label}</span>
  <span class="box rk-field" class:wrong={line}>
    <input
      {id}
      type={shown ? "text" : "password"}
      bind:value
      {placeholder}
      disabled={locked}
      autocomplete={fresh ? "new-password" : "current-password"}
      aria-invalid={line ? true : undefined}
      aria-describedby={line || hint ? `${id}-line` : undefined}
    />
    <button
      class="eye"
      type="button"
      aria-label={shown ? words.field.hidePassword : words.field.showPassword}
      aria-pressed={shown}
      disabled={locked}
      onclick={() => (shown = !shown)}
    >
      {shown ? words.field.hide : words.field.show}
    </button>
  </span>
  {#if line}<FieldError id="{id}-line" text={line} />{:else if hint}<Hint id="{id}-line" text={hint} />{/if}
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
  [data-state="locked"] .box {
    opacity: 0.6;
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
  .eye {
    flex: none;
    min-width: var(--target-small);
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: inherit;
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    cursor: pointer;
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
