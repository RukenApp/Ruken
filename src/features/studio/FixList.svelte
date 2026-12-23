<!-- Xbox Game Pass, studio.html#sentback. A game our AI sent back says so, and its maker can ask a person to look. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import AppealCard from "../../lib/ui/AppealCard.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import GameAction from "./GameAction.svelte";
  import SendButton from "./SendButton.svelte";
  import { post } from "./answers.ts";
  import { editPath, type Fix, type Game } from "./rooms.ts";
  import "./studio.css";

  let { game, fixes, byAi = false }: { game: Game; fixes: Fix[]; byAi?: boolean } = $props();
  const { studio: w, rooms: r, checks } = pickMakerWords(getWords().locale);
  const left = $derived(fixes.filter(f => !f.fixed).length);
  const { appeal } = getWords();
  let status = $state("rest"), asking = $state(false), why = $state(""), ask = $state<"rest" | "sending" | "failed" | "asked">("rest");
  async function send() {
    ask = "sending";
    try {
      await post("/api/make/" + game.slug + "/look-again", { why }, w.mediaFailed);
      ask = "asked";
    } catch { ask = "failed"; }
  }
</script>

<section id="sentback" class="studio rooms rk-solid" data-state={status === "sending" ? status : left ? "to-fix" : "all-fixed"}>
  <a href={resolve("/make")}><Icon name="back" />{game.name}</a>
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
            <a href={resolve(editPath(game.slug, fix.part))}>{fix.fixed ? w.change : r.fix}</a>
          </div>
        {/each}
      </div>
      {#if byAi}
        <p>{r.byAi}</p>
        <Button wide variant="quiet" inert={asking} onclick={() => asking = true}>{appeal.title}</Button>
      {/if}
    </div>
  </div>
  {#if !game.everLive}<GameAction {game} action="throw-away" />{/if}
  {#if game.state === "live"}<GameAction {game} action="take-off" />{/if}
</section>
{#if byAi}
  <AppealCard bind:open={asking} bind:value={why} now={ask} line={r.askLine} askedLine={r.askedLine} onsend={send}
    onclose={() => { if (ask === "asked") location.assign("/make/" + game.slug); }} />
{/if}
