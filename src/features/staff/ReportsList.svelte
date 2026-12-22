<script lang="ts">
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import Tile from "../../lib/ui/Tile.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import StaffPage from "./StaffPage.svelte";
  import ReportRows from "./ReportRows.svelte";
  import { visit, type Reports } from "./views.ts";
  let { onback, view }: { onback?: () => void; view: Reports } = $props();
  const posts = pickStaffWords(getWords().locale);
  const { staff: w } = pickMakerWords(getWords().locale);
</script>

<StaffPage {onback} title={w.reports} room="reports" back="/staff/desk" phase={view.games.length || view.pages.length || view.reviews.length || view.talks.length || view.help.length ? "ready" : "empty"}>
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
  {#each [view.reviews, view.talks] as group, index (index)}
    <Tile title={index ? posts.talks : posts.reviews}>
      {#each group as post (post.kind + post.id)}
        <Row title={post.words || posts.stars(post.stars!)} line={posts.kind[post.kind] + " · " + post.game.name}
          value={posts.count(post.count)} onclick={() => visit("/staff/reports/post/" + post.kind + "/" + post.id)} />
      {:else}<p>{w.none}</p>{/each}
    </Tile>
  {/each}
  <Tile title={posts.help}>
    {#each view.help as answer (answer.id)}
      <Row title={answer.words} line={answer.game} value={posts.count(answer.count)} onclick={() => visit("/staff/reports/help/" + answer.id)} />
    {:else}<p>{w.none}</p>{/each}
  </Tile>
</StaffPage>
