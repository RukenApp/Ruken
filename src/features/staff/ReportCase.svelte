<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import AIFinding from "./AIFinding.svelte";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import YourCall from "./YourCall.svelte";
  import type { Reported } from "./views.ts";
  let { onback, view, initial }: { onback?: () => void; view: Reported; initial?: "take-down" | "leave-up" } = $props();
  const words = getWords(), { staff: w } = pickMakerWords(words.locale);
  // svelte-ignore state_referenced_locally
  let action = $state<"send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready");
</script>

<StaffPage {onback} blocked={!!action} title={w.reports} room="reports" back="/staff/reports" {phase}>
  <h1>{view.name}</h1>
  <Tile title={w.count(view.reports.length)}><ReportRows reports={view.reports} /></Tile>
  {#snippet side()}
    <div class="side">
      {#if view.ai}<AIFinding view={view.ai} would="does" reasons={words.moderation.reasons} />{/if}
      <YourCall {view} bind:action bind:phase />
    </div>
  {/snippet}
</StaffPage>

<style>
  .side { display: grid; gap: var(--space-4); min-width: 0; }
</style>
