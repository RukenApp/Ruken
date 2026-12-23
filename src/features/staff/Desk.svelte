<!-- The Desk until its own unit: who you are on staff, and the rooms you may open. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { Shell } from "./rooms/shell.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { toReport } from "./views.ts";

  let { view }: { view: Shell } = $props();
  const w = pickStaffWords(getWords().locale);
  const rooms = $derived(view.rooms.filter(({ id }) => id !== "desk"));
  const job = $derived(view.firstWeek ? w.jobs.firstWeek(w.jobs[view.job].name) : w.jobs[view.job].name);
</script>

<StaffPage title={w.rooms.desk} room="desk" phase={rooms.length ? "ready" : "empty"}>
  <h2>{view.name}</h2>
  <p>{rooms.length ? `${job} · ${w.jobs[view.job].line}` : job}</p>
  {#if rooms.length}
    <Tile title={w.shell.rooms}>
      <div>{#each rooms as { id, href } (id)}<Row title={w.rooms[id]} {href} {...id === "child_safety" && view.unreported && { line: toReport(view.unreported, w), fresh: true }} />{/each}</div>
    </Tile>
  {:else}<EmptyState icon="clock" title={w.desk.noRooms.title} line={w.desk.noRooms.line} />{/if}
</StaffPage>

<style>
  h2 { margin: 0; font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display); }
</style>
