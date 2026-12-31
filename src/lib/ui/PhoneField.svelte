<!-- A phone number (components.md section 5): the country code button, which opens the country list (a PickerList in a
     Card the page owns), and the number. States: blank, too short, taken or unknown (the page passes why), and country
     not open yet. -->
<script lang="ts">
  import { watchInputWay } from "../pad/input-way.ts";
  import Icon from "./Icon.svelte";
  import FieldError from "./FieldError.svelte";
  import Hint from "./Hint.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label = words.field.phone,
    value = $bindable(""),
    country = "+1",
    placeholder,
    hint,
    error,
    labelAloud = false,
    notOpen = false,
    oncountry,
  }: {
    label?: string;
    value?: string;
    country?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    /** The label is only read aloud: something right above the box says it already. */
    labelAloud?: boolean;
    notOpen?: boolean;
    oncountry?: () => void;
  } = $props();

  const id = $props.id();
  const digits = $derived(value.replace(/\D/g, "").length);
  const line = $derived(notOpen ? words.field.countryNotOpen : error);
  // A number with fewer than 10 digits is too short, whether the page has said so yet or not; a long one it turned
  // down (taken, unknown) is wrong.
  const now = $derived(
    notOpen ? "not-open" : value === "" ? "blank" : digits < 10 ? "too-short" : error ? "wrong" : "filled",
  );
  watchInputWay();
</script>

<div class="field" data-state={now}>
  <label class="label" class:aloud={labelAloud} for={id}>{label}</label>
  <span class="box rk-field" class:wrong={line}>
    <button class="cc" type="button" aria-label={words.field.countryCode(country)} onclick={oncountry}>
      {country}<Icon name="down" size="small" />
    </button>
    <input
      {id}
      type="tel"
      bind:value
      {placeholder}
      autocomplete="tel-national"
      inputmode="tel"
      aria-invalid={line ? true : undefined}
      aria-describedby={line || hint ? `${id}-line` : undefined}
    />
  </span>
  {#if line}<FieldError id="{id}-line" text={line} />{:else if hint}<Hint id="{id}-line" text={hint} />{/if}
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
    padding: 0 var(--space-4) 0 var(--space-2);
    border-radius: var(--radius-field);
  }
  .wrong {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  .cc {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    flex: none;
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    box-shadow: inset calc(var(--thin-line) * -1) 0 0 var(--field-divide, var(--field-edge));
    color: inherit;
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
    cursor: pointer;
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
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .box {
      min-height: var(--field-height-phone);
    }
    input,
    .cc {
      font-size: var(--text-md);
    }
  }
</style>
