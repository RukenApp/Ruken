<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { momentOf, type Report } from "./views.ts";
  let {
    reports,
    reasons,
  }: { reports: Report[]; /** Another list than the one every game's report has. */ reasons?: Record<string, string> } =
    $props();
  const words = getWords(),
    named = $derived<Record<string, string>>(reasons ?? words.moderation.reasons);
</script>

{#each reports as report, index (index)}
  <article>
    <b>{named[report.reason]}</b>
    {#if report.note}<p>{report.note}</p>{/if}
    <small><time datetime={report.changedAt.toISOString()}>{momentOf(report.changedAt, words.locale)}</time></small>
  </article>
{/each}

<style>
  article {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    background: var(--felt);
    border-radius: var(--radius-field);
  }
</style>
