<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import YourCall from "./YourCall.svelte";
  import type { Reported } from "./views.ts";
  let { onback, view, initial }: { onback?: () => void; view: Reported; initial?: "take-down" | "leave-up" } = $props();
  const { staff: w } = pickMakerWords(getWords().locale);
  // svelte-ignore state_referenced_locally
  let action = $state<"send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready");
</script>

<StaffPage {onback} blocked={!!action} title={w.reports} room="reports" back="/staff/reports" {phase}>
  <h1>{view.name}</h1>
  <Tile title={w.count(view.reports.length)}><ReportRows reports={view.reports} /></Tile>
  {#snippet side()}<YourCall {view} bind:action bind:phase />{/snippet}
</StaffPage>
