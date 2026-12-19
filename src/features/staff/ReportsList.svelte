<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import { visit, type Reports } from "./views.ts";
  let { onback, view }: { onback?: () => void; view: Reports } = $props();
  const { staff: w } = pickMakerWords(getWords().locale);
</script>

<StaffPage {onback} title={w.reports} back="/me" phase={view.games.length || view.pages.length ? "ready" : "empty"}>
  <Tile title={w.games}>
    {#each view.games as game (game.game)}
      <Row title={game.name} icon="flag" value={w.count(game.count)} onclick={() => visit("/staff/reports/" + game.game)} />
    {:else}<p>{w.none}</p>{/each}
  </Tile>
  <Tile title={w.pages}>
    {#each view.pages as page (page.handle)}
      <Row title={page.name} line={"@" + page.handle} value={w.count(page.reports.length)} onclick={() => visit("/@" + page.handle)} />
      <ReportRows reports={page.reports} />
    {:else}<p>{w.none}</p>{/each}
  </Tile>
</StaffPage>
