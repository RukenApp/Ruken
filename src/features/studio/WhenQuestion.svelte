<!-- Xbox Game Pass release calendar, studio.html#q-when -->
<script lang="ts">
  import { untrack } from "svelte";
  import Calendar from "../../lib/ui/Calendar.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import TimePicker from "../../lib/ui/TimePicker.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";

  let { today, release = $bindable() }: { today: string; release: string | null } = $props();
  const { common, locale } = getWords();
  const { questions: q, studio: w } = pickMakerWords(locale);
  const times = ["00:00", "09:00", "12:00", "17:00", "20:00", "custom"];
  const start = untrack(() => release);
  const at = start?.slice(11) ?? "12:00";
  let mode = $state(start ? "day" : "now");
  let day = $state(start?.slice(0, 10));
  let shown = $state(untrack(() => (day ?? today).slice(0, 7)));
  let time = $state(times.includes(at) ? at : "custom");
  let hour = $state(String(Number(at.slice(0, 2)) % 12 || 12));
  const savedMinute = at.slice(3);
  let minute = $state(savedMinute);
  let half = $state<"am" | "pm">(Number(at.slice(0, 2)) >= 12 ? "pm" : "am");
  const custom = $derived(String((Number(hour) % 12) + (half === "pm" ? 12 : 0)).padStart(2, "0") + ":" + minute);
  $effect(() => {
    release = mode === "now" ? null : (day ?? "") + "T" + (time === "custom" ? custom : time);
  });
</script>

{#if hides("early") && !start}<p>{w.after}</p>
{:else}<div class="group">
    {#each [{ value: "now", title: q.now, line: w.after }, { value: "day", title: w.day, line: hides("early") ? undefined : w.wish }] as option (option.value)}
      <Button variant="quiet" aria-pressed={mode === option.value} onclick={() => (mode = option.value)}>
        <span>
          {option.title}{#if option.line}<small>{option.line}</small>{/if}
        </span>
      </Button>
    {/each}
  </div>{/if}
{#if mode === "day"}
  <Calendar label={w.day} bind:shown bind:from={day} first={today} />
  <div class="group">
    <h2>{w.time} ({common.central})</h2>
    <Chips
      label={w.time}
      chips={times.map((value, i) => ({ value, label: q.times[i]! }))}
      value={[time]}
      onpick={id => (time = id)}
    />
    {#if time === "custom"}<TimePicker
        label={w.time}
        {savedMinute}
        bind:hour
        bind:minute
        bind:half
        zone={common.central}
      />{/if}
  </div>
{/if}

<style>
  .group :global(button[aria-pressed]) {
    justify-content: start;
    padding: var(--space-3) var(--space-4);
    text-align: left;
  }
  .group :global(button[aria-pressed="true"]) {
    background: var(--felt-deep);
    color: var(--pay-light);
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  small {
    display: block;
    margin-top: var(--space-1);
    color: var(--sage);
    font-size: var(--text-sm);
    font-weight: var(--weight-text);
  }
</style>
