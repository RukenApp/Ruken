<!-- Linktree, studio.html#sharesyes, and #shares.asked for whoever asked -->
<script lang="ts">
  import { untrack } from "svelte";
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { AskedSharer, ShareAskView, ShareReply } from "../../money/money.browser.ts";
  import { ask as send, HOME, payday, signInTo } from "./ask.ts";
  import "../studio.css";

  let { visit = (path: string) => location.assign(path), reload = invalidateAll, ask, begun = false, paid = false, sample }: {
    visit?: (path: string) => void; reload?: () => Promise<void>;
    ask: ShareAskView; /** The month its shares start in has come. */ begun?: boolean; /** Someone can be paid by now. */ paid?: boolean;
    /** For the catalogue: what they pressed last, and what it was answered. */ sample?: { pressed?: ShareReply; outcome?: string; changing?: boolean };
  } = $props();
  const words = getWords(), { locale } = words, w = pickMoneyWords(locale), { answer, shares } = w, { waiting } = shares;
  const percents = new Intl.NumberFormat(locale, { style: "percent" }), list = new Intl.ListFormat(locale);

  let pressed = $state(untrack(() => sample?.pressed)), outcome = $state(untrack(() => sample?.outcome ?? "")), busy = $state(false);
  /** They answered, and look at the question again. Nothing changes until they press. */
  let changing = $state(untrack(() => !!sample?.changing)), heading = $state<HTMLElement>();

  const own = $derived(ask.people.find(({ you }) => you)), others = $derived(ask.people.filter(({ you }) => !you));
  /** An ask that was taken back is gone for everyone but whoever asked, so for the others only this page still knows it. */
  const at = $derived(outcome === "missing" || ask.state === "taken_back" ? "taken-back" : ask.state === "agreed" ? "agreed"
    : ask.yours ? "yes" : changing || !own || own.says === "waiting" ? "mine-to-answer" : own.says);
  const failed = $derived(outcome === "offline" || outcome === "failed");
  const problem = $derived(failed ? answer.failed : outcome === "many" ? w.limited : outcome === "gone" ? w.add.gone : outcome === "over" && !ask.yours ? shares.wrong.over : "");

  const nameOf = (name: string | null) => name ?? w.statement.left, asker = $derived(nameOf(ask.asker));
  const names = (people: AskedSharer[]) => list.format(people.map(({ name }) => nameOf(name)));
  const refused = $derived(names(others.filter(({ says }) => says === "no"))), waitsFor = $derived(names(others.filter(({ says }) => says !== "yes")));
  const percent = (whole: number) => percents.format(whole / 100);
  const day = $derived(payday(ask.from + "-01", locale));
  const look = (reply: ShareReply) => busy ? pressed === reply ? "busy" : "disabled" : failed && pressed === reply ? "failed" : "rest";

  async function press(reply: ShareReply) {
    if (busy) return;
    busy = true;
    pressed = reply;
    outcome = "";
    const said = await send("PUT", "shares/" + ask.id, { answer: reply });
    // What the others answered meanwhile, and what they pressed themselves on another device.
    if (["open", "agreed", "taken_back", "over"].includes(said.outcome)) {
      await reload();
      changing = false;
    }
    outcome = said.outcome;
    busy = false;
    await giveLostFocus(() => heading);
  }
  async function change() {
    changing = true;
    outcome = "";
    await giveLostFocus(() => heading);
  }
</script>

{#snippet back()}<Button wide onclick={() => visit(HOME)}>{w.studio}</Button>{/snippet}

<section class="studio rk-solid" data-ask={at} data-state={busy ? "busy" : problem ? "failed" : "ready"}>
  <a href={resolve(HOME)}><Icon name="back" />{w.studio}</a>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{at === "agreed" ? shares.title : ask.yours ? shares.edit.title : answer.title(asker)}</h1>
    {#if at === "taken-back"}
      <p role="status">{ask.yours ? shares.tookBack : answer.gone}</p>
    {:else if at === "agreed"}
      <p role="status">{begun ? shares.agreed : answer.agreed(day)}</p>
    {:else}
      <p>{ask.asker === null ? shares.oldStay : answer.line(ask.asker)}</p>
      {#if at === "mine-to-answer" && ask.asker !== null}<p class="hint">{answer.what(ask.asker)}</p>{/if}
      {#if !paid}<p class="hint">{answer.today}</p>{/if}
    {/if}
  </div>
  {#if at !== "taken-back"}
    <ul class="panel group" data-people>
      {#each ask.people as { name, you, had, percent: gets }, index (index)}
        <li class="row"><span>{you ? w.statement.you(nameOf(name)) : nameOf(name)}</span><strong>{had === gets ? answer.same(percent(gets)) : answer.from(percent(had), percent(gets))}</strong></li>
      {/each}
    </ul>
  {/if}
  {#if ask.yours && at === "yes"}
    <div class="panel group" data-waiting>
      <h2>{waiting.title}</h2>
      <ul class="group">
        {#each ask.people as { name, you, says }, index (index)}
          <li class="row"><span>{you ? w.statement.you(nameOf(name)) : nameOf(name)}</span><strong class:no={says === "no"}>{says === "yes" ? waiting.yes : says === "no" ? waiting.no : waiting.none}</strong></li>
        {/each}
      </ul>
      <p role="status">{refused ? waiting.refused(refused) : shares.oldStay}</p>
    </div>
  {:else if at === "mine-to-answer"}
    <p class="hint">{own?.percent ? answer.public : answer.lose}</p>
  {:else if at === "yes" || at === "no"}
    <div class="note">
      <Icon name="check" />
      <div>
        <p role="status">{at === "yes" ? answer.saidYes(waitsFor) : answer.saidNo(asker)}</p>
        <Button variant="link" onclick={change}>{answer.change}</Button>
      </div>
    </div>
  {/if}
  <div class="group">
    {#if problem}<FieldError text={problem} />{/if}
    {#if outcome === "gone"}
      <Button wide onclick={() => visit(signInTo("/studio/money/shares/" + ask.id))}>{words.common.signIn}</Button>
    {:else if at === "mine-to-answer"}
      <Button wide state={look("yes")} busyWord={answer.sending} onclick={() => press("yes")}>{answer.yes}</Button>
      <Button wide variant="plain" state={look("no")} busyWord={answer.sending} onclick={() => press("no")}>{answer.no}</Button>
    {:else if ask.yours && at === "yes"}
      {#if refused}<Button wide state={look("again")} busyWord={answer.sending} onclick={() => press("again")}>{waiting.again}</Button>{:else}{@render back()}{/if}
      <Button wide variant="plain" state={look("take_back")} busyWord={answer.sending} onclick={() => press("take_back")}>{waiting.back}</Button>
    {:else}
      {@render back()}
    {/if}
  </div>
</section>

<style>
  ul { margin: 0; list-style: none; }
  ul:not(.panel) { padding: 0; }
  li strong { text-align: end; }
  .no { color: var(--wrong); }
  .note { display: flex; gap: var(--space-2); }
  .note div { min-width: 0; }
  .note :global(.button) { padding-inline: 0; }
</style>
