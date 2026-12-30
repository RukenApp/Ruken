<!-- Xbox Game Pass, studio.html#autocheck -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { editPath, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  let { game, report }: { game: Game; report: { fileCount: number; totalBytes: number; unlistedHosts: string[] } } =
    $props();
  const { rooms: r, checks, gameFiles: w } = pickMakerWords(getWords().locale);
  const found = $derived(report.unlistedHosts.length > 0);
</script>

<RoomTop href={"/make/" + game.slug + "/check"} label={game.name} />
<section id="autocheck" class="studio rk-solid" data-state={found ? "found" : "clean"}>
  <h1>{r.machine}</h1>
  <div class="panel sheet">
    <div class="row">
      <b>{checks.files(report.fileCount, Math.ceil(report.totalBytes / 10000) / 100)}</b><Icon name="check" />
    </div>
    {#if found}
      <h2>{w.unlisted}</h2>
      {#each report.unlistedHosts as host, i (host)}
        <div class="row">
          <span>{host}</span>
          <a href={resolve(editPath(game.slug, "files", "check") + "&host=" + i)}>{w.add}</a>
        </div>
      {/each}
    {:else}
      <div class="row"><b>{w.listed}</b><Icon name="check" /></div>
    {/if}
  </div>
  <a href={resolve("/make/" + game.slug + "/check")}>{r.check}</a>
</section>
