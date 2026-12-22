<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { dayWords } from "../checks/checks.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { waited, visit, type Queue } from "./views.ts";
  let { onback, view }: { onback?: () => void; view: Queue } = $props();
  const { staff: w, checks, gameFiles, locale } = pickMakerWords(getWords().locale);
</script>

<StaffPage {onback} title={w.queue} room="games" back="/staff/desk" phase={view.waiting.length ? "ready" : "empty"}>
  <Tile title={checks.list(view.waiting.length)}>
    {#each view.waiting as item (item.game)}
      <Row title={item.name} line={[item.maker, w.kind[item.kind], waited(item.since, view.now, locale)].join(" · ")}
        icon={item.flagged ? "flag" : "games"} onclick={() => visit("/staff/games/" + item.game)}>
        {#snippet below()}{#if item.flagged}<b>{gameFiles.flagged}</b>{/if}{/snippet}
      </Row>
    {/each}
  </Tile>
  {#snippet side()}
    <Tile title={w.friday}>
      <small>{dayWords(view.week.day)}</small>
      <b>{w.seats(view.week.taken, view.week.seats)}</b>
      <progress max={view.week.seats} value={view.week.taken} aria-label={w.friday}></progress>
    </Tile>
    <Button wide variant="quiet" onclick={() => visit("/staff/reports")}>{w.reports}</Button>
  {/snippet}
</StaffPage>
<style>
  progress { width: 100%; accent-color: var(--pay-light); }
  :global(.staff .row .below:empty) { display: none; }
</style>
