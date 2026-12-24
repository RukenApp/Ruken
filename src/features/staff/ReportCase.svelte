<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import AIFinding from "./AIFinding.svelte";
  import GameStore, { type Sample as StoreSample } from "./GameStore.svelte";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import YourCall from "./YourCall.svelte";
  import type { Reported } from "./views.ts";
  let { onback, view, initial, store }: { onback?: () => void; view: Reported; initial?: "take-down" | "leave-up"; /** For the catalogue. */ store?: StoreSample } = $props();
  const words = getWords(), { staff: w } = pickMakerWords(words.locale);
  // svelte-ignore state_referenced_locally
  let action = $state<"send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready"), storing = $state(false);
</script>

<StaffPage {onback} blocked={!!action || storing} title={w.reports} room="reports" back="/staff/reports" {phase}>
  <h1>{view.name}</h1>
  {#if view.reports.length}
    <Tile title={w.count(view.reports.length)}><ReportRows reports={view.reports} /></Tile>
  {:else}<p>{w.none}</p>{/if}
  {#snippet side()}
    <div class="side">
      {#if view.ai}<AIFinding view={view.ai} would="does" reasons={words.moderation.reasons} />{/if}
      {#if view.reports.length}<div inert={storing}><YourCall {view} bind:action bind:phase /></div>{/if}
      {#if view.store}<GameStore {view} store={view.store} sample={store} blocked={!!action} bind:asking={storing} />{/if}
    </div>
  {/snippet}
</StaffPage>

<style>
  .side { display: grid; gap: var(--space-4); min-width: 0; }
</style>
