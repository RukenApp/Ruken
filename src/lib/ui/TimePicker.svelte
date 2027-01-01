<!-- A time of day (components.md section 5): hour, minute, and AM or PM, each one of our own lists. The page names the
     zone in the line under it (Central Time in Studio). -->
<script lang="ts">
  import Hint from "./Hint.svelte";
  import ListPick from "./ListPick.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    hour = $bindable(""),
    minute = $bindable(""),
    savedMinute,
    half = $bindable(""),
    zone,
  }: {
    label: string;
    hour?: string;
    minute?: string;
    savedMinute?: string;
    half?: "" | "am" | "pm";
    zone?: string;
  } = $props();

  const hours = Array.from({ length: 12 }, (_, at) => ({ value: String(at + 1), label: String(at + 1) }));
  const steps = Array.from({ length: 12 }, (_, at) => String(at * 5).padStart(2, "0"));
  const minutes = $derived(
    (savedMinute && !steps.includes(savedMinute) ? [...steps, savedMinute].sort() : steps).map(value => ({
      value,
      label: value,
    })),
  );
  const halves = [
    { value: "am", label: words.time.am },
    { value: "pm", label: words.time.pm },
  ];
</script>

<fieldset class="field" data-state={hour !== "" && minute !== "" && half !== "" ? "picked" : "none"}>
  <legend class="label">{label}</legend>
  <div class="three">
    <ListPick label={words.time.hour} choices={hours} bind:value={hour} />
    <ListPick label={words.time.minute} choices={minutes} bind:value={minute} />
    <ListPick
      label={words.time.half}
      choices={halves}
      bind:value={() => half, next => (half = next as "" | "am" | "pm")}
    />
  </div>
  {#if zone}<Hint text={zone} />{/if}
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
    grid-template-columns: repeat(2, minmax(0, 1fr)) minmax(max-content, 1fr);
    gap: var(--space-2);
  }
  /* On an upright phone AM or PM takes its own row, so every list shows its whole word. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .three {
      grid-template-columns: 1fr 1fr;
    }
    .three > :global(:last-child) {
      grid-column: 1 / -1;
    }
  }
</style>
