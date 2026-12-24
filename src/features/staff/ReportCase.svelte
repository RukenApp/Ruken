<script lang="ts">
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import AIFinding from "./AIFinding.svelte";
  import GameMedia from "./GameMedia.svelte";
  import LockCard from "./LockCard.svelte";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import YourCall from "./YourCall.svelte";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { LockAsk, Reported } from "./views.ts";
  let { onback, view, initial }: { onback?: () => void; view: Reported; initial?: "take-down" | "leave-up" } = $props();
  const words = getWords(), { staff: w, checks } = pickMakerWords(words.locale), staff = pickStaffWords(words.locale);
  // svelte-ignore state_referenced_locally
  let action = $state<"accept" | "send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready"), asking = $state<LockAsk>();
</script>

<StaffPage {onback} blocked={!!action || !!asking} title={w.reports} room="reports" back="/staff/reports" {phase}>
  <h1>{view.name}</h1>
  <Tile title={w.answers}>
    <p>{staff.by(view.maker)}</p>
    {#each [[checks.parts.one_line[0], view.oneLine], [checks.parts.about[0], view.about]] as [title, said] (title)}
      {#if said}<div><small>{title}</small><p>{said}</p></div>{/if}
    {/each}
    {#if view.href}<div><Row icon="play" title={staff.gameCase.play} line={staff.gameCase.playLine} href={view.href} /></div>
    {:else}<p>{staff.gameCase.off}</p>{/if}
  </Tile>
  <GameMedia clips={view.clips} pictures={view.pictures} lock={view.lock} room="reports" onlock={ask => asking = ask} />
  {#if view.reports.length}<Tile title={w.count(view.reports.length)}><ReportRows reports={view.reports} /></Tile>{/if}
  {#snippet side()}
    <div class="side" inert={!!asking}>
      {#if view.ai}<AIFinding view={view.ai} would="does" reasons={words.moderation.reasons} />{/if}
      <YourCall {view} bind:action bind:phase />
    </div>
  {/snippet}
</StaffPage>
<LockCard bind:ask={asking} lock={view.lock} />

<style>
  .side { display: grid; gap: var(--space-4); min-width: 0; }
</style>
