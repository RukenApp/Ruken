<!-- Xbox Game Pass, studio.html#check -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import { counterOf } from "../games/games.browser.ts";
  import AnswerList from "./AnswerList.svelte";
  import SendButton from "./SendButton.svelte";
  import GameAction from "./GameAction.svelte";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import OwnerSaid from "./OwnerSaid.svelte";
  import type { Asked, Game, Summary } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    game,
    asked = null,
    answers,
    agreed,
    acceptance,
    report,
  }: {
    game: Game;
    asked?: Asked;
    answers: Summary;
    agreed: boolean;
    acceptance: string;
    report: string | null;
  } = $props();
  const { rooms: r, studio: w, questions: q } = pickMakerWords(getWords().locale),
    t = pickTryWords(getWords().locale);
  const c = pickChangesWords(getWords().locale),
    edits = $derived(!!asked?.edits),
    open = $derived(!!asked?.ask && !asked.ask.back);
  const base = $derived("/make/" + game.slug);
  const missing = $derived(answers.missing === "whats-in" ? q.whatsIn : answers.missing && q[answers.missing]);
  let status = $state("rest");
</script>

<RoomTop href="/make" label={w.games}>
  {#snippet buttons()}<a href={resolve("/make?saved")}>{w.later}</a>{/snippet}
</RoomTop>
<section
  id="check"
  class="studio rooms rk-solid"
  data-state={game.sent ? "waiting" : status === "rest" ? (answers.missing ? "missing" : "ready") : status}
>
  <div class="columns">
    <div class="stack">
      <div class="group">
        <strong class="hint">{r.last}</strong>
        <h1>{game.sent ? w.waiting : r.check}</h1>
        <p>{acceptance}</p>
        <a href={resolve("/(public)/help/[article=article]", { article: "why-we-check-games" })}>{r.whyCheck}</a>
      </div>
      {#if answers.copied}
        <div class="panel sheet">
          <h2>{r.try}</h2>
          <a class="act" data-sveltekit-preload-data="off" href={resolve(base + "/play")}>
            <Icon name="play" />{r.play}
          </a>
          {#if !edits}<a class="act" data-sveltekit-preload-data="off" href={resolve(base + "/try")}>
              <Icon name="phone" />{t.phone}
            </a>{/if}
        </div>
      {/if}
      {#if report}
        <div class="group">
          <p>{report === "found" ? r.found : r.machine}</p>
          <a href={resolve(base + "/report")}>{r.report}</a>
        </div>
      {/if}
      <OwnerSaid {asked} />
      {#if edits && answers.missing === "files"}
        <p>{c.mine.files}</p>
      {:else if answers.missing}
        <FieldError text={q.unfinished} /><a href={resolve(base + "/" + answers.missing)}>
          {w.resume(counterOf(answers.missing).n)}
          {typeof missing === "function" ? missing(answers.name) : missing}
        </a>
      {:else if game.sent || game.state === "sent_back"}
        <a href={resolve(base)}>{r.home}</a>
      {:else if edits}
        {#if open}<p role="status">{c.mine.asked}</p>{:else}<SendButton
            slug={game.slug}
            seen={game.seen}
            label={asked?.ask ? c.mine.again : c.mine.ask}
            bind:status
          />{/if}
      {:else if asked?.waits}
        <a class="act main" href={resolve(base + "/ok")}>{c.look}</a>
      {:else if !agreed}
        <a href={resolve(base + "/agreement")}>{w.deal}</a>
      {:else}
        <SendButton slug={game.slug} seen={game.seen} label={r.send} asksMine={game.asksMine} bind:status />
      {/if}
    </div>
    <AnswerList slug={game.slug} {answers} from="check" {edits} />
  </div>
  {#if !game.everLive && !edits}<GameAction {game} action="throw-away" />{/if}
</section>
