<!-- Our own month grid, never the device's (components.md section 5): one day, or a run of days (Studio's sale days).
     Days before `first` and after `last` are dimmed and can't be picked. Dates are plain "YYYY-MM-DD" words, so no time zone shifts them;
     the page says the zone in the line under it. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label,
    shown = $bindable(),
    from = $bindable(),
    to = $bindable(),
    range = false,
    first,
    last,
    onpick,
  }: {
    label: string;
    /** The month on show, as "YYYY-MM". */
    shown: string;
    from?: string;
    to?: string;
    range?: boolean;
    first?: string;
    last?: string;
    onpick?: (from: string, to?: string) => void;
  } = $props();

  const pad = (n: number) => String(n).padStart(2, "0");
  const year = $derived(Number(shown.slice(0, 4)));
  const month = $derived(Number(shown.slice(5, 7)));
  const monthName = $derived(words.field.months[month - 1] ?? "");
  const lead = $derived((new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7);
  const count = $derived(new Date(Date.UTC(year, month, 0)).getUTCDate());
  const days = $derived(Array.from({ length: count }, (_, at) => `${shown}-${pad(at + 1)}`));
  const step = (by: number) => {
    const at = new Date(Date.UTC(year, month - 1 + by, 1));
    shown = `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}`;
  };
  const pick = (day: string) => {
    if (range && from !== undefined && to === undefined && day > from) to = day;
    else {
      from = day;
      to = undefined;
    }
    onpick?.(from, to);
  };
  const inRun = (day: string) => from !== undefined && to !== undefined && day > from && day < to;
</script>

<div class="cal" data-state={from === undefined ? "none" : range && to === undefined ? "half" : "picked"}>
  <div class="top">
    <button class="step" type="button" aria-label={words.calendar.before} onclick={() => step(-1)}>
      <Icon name="back" size="small" />
    </button>
    <b aria-live="polite">{words.calendar.title(monthName, year)}</b>
    <button class="step" type="button" aria-label={words.calendar.after} onclick={() => step(1)}>
      <Icon name="next" size="small" />
    </button>
  </div>
  <div class="grid" role="group" aria-label={label}>
    {#each words.calendar.days as name (name)}<span class="head" aria-hidden="true">{name}</span>{/each}
    {#each days as day, at (day)}
      <button
        class="day"
        class:on={day === from || day === to}
        class:run={inRun(day)}
        type="button"
        style={at === 0 ? `grid-column-start: ${lead + 1}` : undefined}
        disabled={(first !== undefined && day < first) || (last !== undefined && day > last)}
        aria-pressed={day === from || day === to}
        aria-label={words.calendar.day(monthName, at + 1)}
        onclick={() => pick(day)}
      >
        {at + 1}
      </button>
    {/each}
  </div>
</div>

<style>
  .cal {
    display: grid;
    gap: var(--space-3);
    width: 100%;
    max-width: var(--card-width-upright);
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .step {
    display: grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    border: 0;
    border-radius: var(--radius-round);
    background: var(--felt-raised);
    color: var(--chalk);
    cursor: pointer;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: var(--space-1);
  }
  .head {
    text-align: center;
    color: var(--sage);
    font: var(--weight-strong) var(--text-xs) / 2 var(--font-text);
  }
  .day {
    min-height: var(--day);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  .day:disabled {
    color: var(--past);
    cursor: default;
  }
  .run {
    background: var(--felt-raised);
  }
  .on {
    background: var(--pay);
    color: var(--chalk);
  }
</style>
