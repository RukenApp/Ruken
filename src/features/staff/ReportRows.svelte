<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import type { Report } from "./views.ts";
  let { reports }: { reports: Report[] } = $props();
  const words = getWords();
  const time = new Intl.DateTimeFormat(words.locale, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: "UTC" });
</script>

{#each reports as report, index (index)}
  <article>
    <b>{words.moderation.reasons[report.reason as keyof typeof words.moderation.reasons]}</b>
    {#if report.note}<p>{report.note}</p>{/if}
    <small><time datetime={report.changedAt.toISOString()}>{time.format(report.changedAt)}</time></small>
  </article>
{/each}
<style>
  article { display: grid; gap: var(--space-2); padding: var(--space-4); background: var(--felt); border-radius: var(--radius-field); }
</style>
