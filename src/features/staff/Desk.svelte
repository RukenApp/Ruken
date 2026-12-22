<!-- The Desk until its own unit: who you are on staff, and the rooms you may open. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { Shell } from "./rooms/shell.browser.ts";
  import StaffPage from "./StaffPage.svelte";

  let { view }: { view: Shell } = $props();
  const w = pickStaffWords(getWords().locale);
  const rooms = $derived(view.rooms.filter(({ id }) => id !== "desk"));
</script>

<StaffPage title={w.rooms.desk} room="desk" phase={rooms.length ? "ready" : "empty"}>
  <h1>{view.name}</h1>
  <p>{w.jobs[view.job].name} · {w.jobs[view.job].line}</p>
  {#if rooms.length}
    <Tile title={w.shell.rooms}>
      <div>{#each rooms as { id, href } (id)}<Row title={w.rooms[id]} {href} />{/each}</div>
    </Tile>
  {/if}
</StaffPage>
