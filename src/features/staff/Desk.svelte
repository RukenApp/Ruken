<!-- The Desk until its own unit: who you are on staff, the rooms you may open, and the refunds you can answer. Reference:
     Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, type ComponentProps } from "svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AskCard, { type Sample as AskSample } from "./AskCard.svelte";
  import type { DeskView } from "./rooms/desk.browser.ts";
  import type { Shell } from "./rooms/shell.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { toReport } from "./views.ts";

  let { view, desk, sample }: { view: Shell; desk?: DeskView; /** For the catalogue. Its answer is to the first ask. */ sample?: AskSample } = $props();
  const w = pickStaffWords(getWords().locale);
  const rooms = $derived(view.rooms.filter(({ id }) => id !== "desk")), finds = $derived(rooms.some(({ id }) => id === "find"));
  const job = $derived(view.firstWeek ? w.jobs.firstWeek(w.jobs[view.job].name) : w.jobs[view.job].name);
  let asks = $derived(desk?.asks ?? []), said = $state("");
  /** The ask whose card is open. */
  let open = $state<string>();
  let list: HTMLElement;

  /** An answered ask goes, and the list takes the focus its button had. */
  const answered: ComponentProps<typeof AskCard>["onanswered"] = after => {
    asks = asks.flatMap(one => one.id !== after.ask.id ? [one] : after.refund?.waits ? [after.refund.waits] : []);
    said = after.said;
    void tick().then(() => list.focus({ preventScroll: true }));
  };
</script>

<StaffPage title={w.rooms.desk} room="desk" phase={rooms.length || asks.length ? "ready" : "empty"} blocked={!!open}>
  <h2>{view.name}</h2>
  <p>{rooms.length ? `${job} · ${w.jobs[view.job].line}` : job}</p>
  <div class="list" tabindex="-1" bind:this={list}>
    {#if rooms.length}
      <Tile title={w.shell.rooms}>
        <div>{#each rooms as { id, href } (id)}<Row title={w.rooms[id]} {href} {...id === "child_safety" && view.unreported && { line: toReport(view.unreported, w), fresh: true }} />{/each}</div>
      </Tile>
    {:else if !asks.length}<EmptyState icon="clock" title={w.desk.noRooms.title} line={w.desk.noRooms.line} />{/if}
    {#if asks.length}
      <h2>{w.secondYes.title}</h2>
      {#each asks as ask, i (ask.id)}
        <AskCard {ask} now={desk!.now} linked={finds} sample={i ? undefined : sample} blocked={!!open}
          bind:asking={() => open === ask.id, on => { if (on) open = ask.id; else if (open === ask.id) open = undefined; }} onanswered={answered} />
      {/each}
    {/if}
  </div>
</StaffPage>
{#if said}<Toast message={said} ongone={() => said = ""} />{/if}

<style>
  .list { display: grid; gap: var(--space-4); min-width: 0; }
  .list:focus { outline: none; }
  h2 { margin: 0; font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display); }
</style>
