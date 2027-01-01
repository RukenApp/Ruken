<!-- A TextField with the search picture and Clear (components.md section 5). The page says how the search is going:
     looking, results, nothing found or not working; blank and typing come from the box itself. -->
<script lang="ts">
  import { watchInputWay } from "../pad/input-way.ts";
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    name,
    maxlength,
    value = $bindable(""),
    placeholder,
    search = "idle",
    oninput,
  }: {
    label: string;
    name?: string;
    maxlength?: number;
    value?: string;
    placeholder?: string;
    search?: "idle" | "looking" | "results" | "nothing" | "failed";
    oninput?: (value: string) => void;
  } = $props();

  let focused = $state(false);
  const now = $derived(search !== "idle" ? search : focused ? "typing" : value === "" ? "blank" : "typing");
  watchInputWay();
</script>

<div class="search" data-state={now}>
  <label class="box rk-field">
    <Icon name="search" size="small" />
    <input
      type="search"
      {name}
      {maxlength}
      bind:value
      {placeholder}
      aria-label={label}
      enterkeyhint="search"
      onfocus={() => (focused = true)}
      onblur={() => (focused = false)}
      oninput={event => oninput?.(event.currentTarget.value)}
    />
    {#if search === "looking"}<Spinner />{/if}
    {#if value !== ""}
      <button
        class="clear"
        type="button"
        aria-label={words.field.clear}
        onclick={event => {
          event.currentTarget.closest("label")?.querySelector("input")?.focus();
          value = "";
          oninput?.(value);
        }}
      >
        <Icon name="close" size="small" />
      </button>
    {/if}
  </label>
  {#if search === "nothing"}<p class="line" role="status">{words.field.nothingFound}</p>{/if}
  {#if search === "failed"}<p class="line bad" role="alert">{words.field.notWorking}</p>{/if}
  {#if search === "looking"}<span class="hidden" role="status">{words.field.looking}</span>{/if}
</div>

<style>
  .search {
    display: grid;
    gap: var(--space-2);
    width: 100%;
  }
  .box {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--field-height);
    padding: 0 var(--space-2) 0 var(--space-4);
    border-radius: var(--radius-field);
  }
  input {
    flex: 1;
    width: 0;
    min-width: 0;
    min-height: var(--target-small);
    border: 0;
    text-overflow: ellipsis;
    background: none;
    color: inherit;
    font: var(--weight-text) var(--text-lg) / 1 var(--font-text);
    appearance: none;
  }
  input::-webkit-search-cancel-button {
    display: none;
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
  .line {
    margin: 0;
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
    color: var(--sage);
  }
  .bad {
    color: var(--wrong);
  }
  .hidden {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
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
