<!-- What the reader asked about one thing, and what a person at Ruken answered. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { LineQuestion } from "../../money/money.browser.ts";
  import { moneyFormat } from "./written.ts";

  let { questions }: { questions: LineQuestion[] } = $props();
  const { locale } = getWords(),
    { ask } = pickMoneyWords(locale),
    f = moneyFormat(locale);
</script>

{#each questions as { says, answer, answeredOn }, at (at)}
  <div class="asked" data-asked={answer === null ? "waiting" : "answered"}>
    <p>{ask.yours(says)}</p>
    <p class="hint">{answer !== null && answeredOn ? ask.answered(f.day(answeredOn)) : ask.asked}</p>
    {#if answer !== null}<p>{answer}</p>{/if}
  </div>
{/each}

<style>
  .asked {
    display: grid;
    grid-column: 1 / -1;
    gap: var(--space-1);
    padding: var(--space-2) var(--space-3);
    margin-bottom: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
    overflow-wrap: anywhere;
  }
  .asked p {
    margin: 0;
    white-space: pre-line;
  }
</style>
