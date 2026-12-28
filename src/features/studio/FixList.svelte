<!-- Xbox Game Pass, studio.html#sentback and its .link. A game our AI sent back says so, and any person may look at it again. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import type { AppealState } from "../actions/actions.browser.ts";
  import AskAgain from "./AskAgain.svelte";
  import GameAction from "./GameAction.svelte";
  import SendButton from "./SendButton.svelte";
  import { editPath, type Fix, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let { game, fixes, byAi = false, look }: { game: Game; fixes: Fix[]; byAi?: boolean; /** Where the ask to look again stands. */ look?: AppealState | null } = $props();
  const { studio: w, rooms: r, checks } = pickMakerWords(getWords().locale);
  const left = $derived(fixes.filter(f => !f.fixed).length);
  let status = $state("rest");
</script>

<RoomTop href="/make" label={game.name} />
<section id="sentback" class="studio rooms rk-solid" data-state={status === "sending" ? status : left ? "to-fix" : "all-fixed"}>
  <div class="columns">
    <div class="stack">
      <strong class="hint">{game.state === "live" ? w.returned : w.state.sentBack}</strong>
      <h1>{left ? r.fixes(game.name, left) : r.all}</h1>
      {#if left}<p>{r.fixHelp}</p>{/if}
      <SendButton slug={game.slug} label={r.again} disabled={!!left} bind:status />
    </div>
    <!-- What was wrong comes first, and then how to say it wasn't. -->
    <div class="stack">
      <div class="panel sheet">
        {#each fixes as fix (fix.part)}
          <div class="row" data-state={fix.fixed ? "fixed" : "to-fix"}>
            <div class="group"><b>{checks.parts[fix.part][0]}</b>
              {#if fix.fixed}<span><Icon name="check" />{r.fixed}</span>{:else}<span class="issue">{fix.reason}</span>{/if}
            </div>
            <a class="act" class:main={!fix.fixed} href={resolve(editPath(game.slug, fix.part))}>{fix.fixed ? w.change : r.fix}</a>
          </div>
        {/each}
      </div>
      {#if byAi}<p>{r.byAi}</p>{/if}
      {#if look}<AskAgain slug={game.slug} {look} {byAi} />{/if}
    </div>
  </div>
  {#if !game.everLive}<GameAction {game} action="throw-away" />{/if}
  {#if game.state === "live"}<GameAction {game} action="take-off" />{/if}
</section>
