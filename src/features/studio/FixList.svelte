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
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import OwnerSaid from "./OwnerSaid.svelte";
  import { editPath, type Asked, type Fix, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    game,
    asked = null,
    fixes,
    byAi = false,
    look,
  }: {
    game: Game;
    asked?: Asked;
    fixes: Fix[];
    byAi?: boolean;
    /** Where the ask to look again stands. */ look?: AppealState | null;
  } = $props();
  const { studio: w, rooms: r, checks } = pickMakerWords(getWords().locale);
  const left = $derived(fixes.filter(f => !f.fixed).length);
  const c = pickChangesWords(getWords().locale),
    edits = $derived(!!asked?.edits),
    open = $derived(!!asked?.ask && !asked.ask.back);
  const mayFix = (part: Fix["part"]) => part !== "files" && part !== "other_websites";
  let status = $state("rest");
</script>

<RoomTop href="/make" label={game.name} />
<section
  id="sentback"
  class="studio rooms rk-solid"
  data-state={status === "sending" ? status : left ? "to-fix" : "all-fixed"}
>
  <div class="columns">
    <div class="stack">
      <strong class="hint">{game.state === "live" ? w.returned : w.state.sentBack}</strong>
      <h1>{left ? r.fixes(game.name, left) : r.all}</h1>
      {#if left}<p>{r.fixHelp}</p>{/if}
      <OwnerSaid {asked} />
      {#if open && edits}<p role="status">{c.mine.asked}</p>
      {:else if asked?.waits && !left}<a class="act main" href={resolve("/make/" + game.slug + "/ok")}>{c.look}</a>
      {:else}<SendButton
          slug={game.slug}
          seen={game.seen}
          label={edits ? (asked?.ask ? c.mine.again : c.mine.ask) : r.again}
          disabled={!!left}
          asksMine={!edits && game.asksMine}
          bind:status
        />{/if}
    </div>
    <!-- What was wrong comes first, and then how to say it wasn't. -->
    <div class="stack">
      <div class="panel sheet">
        {#each fixes as fix (fix.part)}
          <div class="row" data-state={fix.fixed ? "fixed" : "to-fix"}>
            <div class="group">
              <b>{checks.parts[fix.part][0]}</b>
              {#if fix.fixed}<span><Icon name="check" />{r.fixed}</span>{:else}<span class="issue">
                  {fix.reason}
                </span>{/if}
              {#if edits && !fix.fixed && !mayFix(fix.part)}<span class="hint">{c.mine.files}</span>{/if}
            </div>
            {#if !edits || mayFix(fix.part)}<a
                class="act"
                class:main={!fix.fixed}
                href={resolve(editPath(game.slug, fix.part))}
              >
                {fix.fixed ? w.change : r.fix}
              </a>{/if}
          </div>
        {/each}
      </div>
      {#if byAi}<p>{r.byAi}</p>{/if}
      {#if look === "open" && asked?.waits}{#if left}<a class="act main" href={resolve("/make/" + game.slug + "/ok")}>
            {c.look}
          </a>{/if}
      {:else if look && !edits}<AskAgain slug={game.slug} {look} {byAi} />{/if}
    </div>
  </div>
  {#if !game.everLive && !edits}<GameAction {game} action="throw-away" />{/if}
  {#if game.state === "live" && !edits}<GameAction {game} action="take-off" />{/if}
</section>
