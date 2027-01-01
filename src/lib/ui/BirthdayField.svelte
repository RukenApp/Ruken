<!-- A birthday (components.md section 5): three lists of our own, month, day and year, never the device's date picker.
     States: none picked, picked (all three). The page passes the years to offer and the line under it. -->
<script lang="ts">
  import FieldError from "./FieldError.svelte";
  import Hint from "./Hint.svelte";
  import ListPick from "./ListPick.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    month = $bindable(""),
    day = $bindable(""),
    year = $bindable(""),
    years,
    onlist,
    hint,
    error,
  }: {
    label: string;
    month?: string;
    day?: string;
    year?: string;
    years: number[];
    onlist?: (part: "month" | "day" | "year", choices: { value: string; label: string }[]) => void;
    hint?: string;
    error?: string;
  } = $props();

  const id = $props.id();
  const months = words.field.months.map((name, at) => ({ value: String(at + 1), label: name }));
  const most = $derived(month === "" ? 31 : new Date(year === "" ? 2000 : Number(year), Number(month), 0).getDate());
  const days = $derived(Array.from({ length: most }, (_, at) => ({ value: String(at + 1), label: String(at + 1) })));
  const yearList = $derived(years.map(one => ({ value: String(one), label: String(one) })));
  const now = $derived(error ? "wrong" : month !== "" && day !== "" && year !== "" ? "picked" : "none");
  $effect(() => {
    if (day !== "" && Number(day) > most) day = String(most);
  });
</script>

<fieldset class="field" data-state={now} aria-describedby={error || hint ? `${id}-line` : undefined}>
  <legend class="label">{label}</legend>
  <div class="three">
    <ListPick
      label={words.field.month}
      choices={months}
      bind:value={month}
      onopen={onlist ? () => onlist?.("month", months) : undefined}
    />
    <ListPick
      label={words.field.day}
      choices={days}
      bind:value={day}
      onopen={onlist ? () => onlist?.("day", days) : undefined}
    />
    <ListPick
      label={words.field.year}
      choices={yearList}
      bind:value={year}
      onopen={onlist ? () => onlist?.("year", yearList) : undefined}
    />
  </div>
  {#if error}<FieldError id="{id}-line" text={error} />{:else if hint}<Hint id="{id}-line" text={hint} />{/if}
</fieldset>

<style>
  .field {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }
  .label {
    padding: 0;
    margin-bottom: var(--space-2);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .three {
    display: grid;
    grid-template-columns: 2fr minmax(max-content, 1fr) minmax(max-content, 1.4fr);
    gap: var(--space-2);
  }
  /* On an upright phone the month takes its own row, so every list shows its whole word. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .three {
      grid-template-columns: minmax(max-content, 1fr) minmax(max-content, 1fr);
    }
    .three > :global(:first-child) {
      grid-column: 1 / -1;
    }
  }
</style>
