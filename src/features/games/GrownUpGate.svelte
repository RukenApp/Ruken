<!-- Xbox Game Pass age gate with the Studio Didit handoff. -->
<script lang="ts">
  import Card from "../../lib/ui/Card.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import type { Gate, Mark } from "./page.ts";
  const words = getWords(),
    w = words.ageCheck;
  let {
    marks,
    initial = "start",
    next,
    go = words.play.play,
    onclose,
    onplay,
  }: {
    marks: Mark[];
    initial?: Gate;
    onclose?: () => void;
    onplay?: () => void;
    /** Where the check comes back to, when that isn't this page, and what its last button then says. */
    next?: string;
    go?: string;
  } = $props();
  let stage = $state<Gate>("start");
  let pending: AbortController | undefined;
  $effect(() => {
    stage = initial;
    // A new provider result supersedes any in-flight retry.
    return () => pending?.abort();
  });
  const warnings = $derived(marks.filter(mark => mark !== "none"));
  async function start() {
    const abort = (pending = new AbortController());
    stage = "waiting";
    try {
      const response = await fetch("/api/accounts/age-check/start", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ next: next ?? location.pathname + "?checked=1" }),
        signal: waitOrLeave(abort.signal),
      });
      if (response.status === 429) return void (stage = abort.signal.aborted ? stage : "many");
      if (!response.ok) throw new Error();
      const result = await response.json();
      if (abort.signal.aborted) return;
      if (result.passed) stage = "passed";
      else if (result.url) location.assign(result.url);
      else stage = "unavailable";
    } catch {
      if (!abort.signal.aborted) stage = "unavailable";
    }
  }
</script>

<Card open title={w.title} {onclose}>
  <div data-age-check="" data-state={stage} role="status">
    <div class="rating">
      <b>{words.gamePage.ages.age_18}</b>
      {#if warnings.length}
        {w.has}
        {#each warnings as mark (mark)}<span>{words.gamePage.marks[mark]}</span>{/each}
      {/if}
    </div>
    <p>{stage === "start" ? w.line : w[stage]}</p>
  </div>
  {#snippet actions()}
    <div class="choices">
      {#if stage === "passed"}
        <Button wide data-pad-first="" onclick={onplay}>{go}</Button>
      {:else if stage !== "many"}
        <Button
          wide
          data-pad-first=""
          state={stage === "waiting" ? "busy" : "rest"}
          busyWord={words.common.loading}
          onclick={start}
        >
          {stage === "start" ? w.start : words.common.tryAgain}
        </Button>
      {/if}
      <Button wide variant="quiet" data-pad-first={stage === "many" ? "" : undefined} onclick={onclose}>
        {w.back}
      </Button>
    </div>
  {/snippet}
</Card>

<style>
  b {
    font: var(--weight-strong) var(--title-lg)/1 var(--font-text);
  }
  .rating {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    flex-wrap: wrap;
    margin-bottom: var(--space-2);
  }
  span {
    border: var(--thin-line) solid var(--sage);
    border-radius: var(--radius-chip);
    padding: var(--space-1) var(--space-2);
  }
  .choices {
    display: grid;
    gap: var(--space-2);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    b {
      font-size: var(--title-sm);
    }
    .choices {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
