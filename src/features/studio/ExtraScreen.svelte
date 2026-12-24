<!-- Xbox Game Pass, studio.html#x-one, #x-more and #xoutq -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { post } from "./answers.ts";
  import { LOOKS, partsOf, unanswered, workOn, type Closed, type MyExtra } from "./extras.ts";
  import "./studio.css";

  let { visit = (path: string) => location.assign(path), slug, extra, closed = null, inbox = false, ask, takenOut = false, sample = "" }: {
    visit?: (path: string) => void; slug: string; extra: MyExtra; /** A game its maker took off can only be read here. */ closed?: Closed;
    /** They came from the Studio inbox, so Back goes there. */ inbox?: boolean;
    /** For the catalogue: a card that is open, the note after taking it out, and what went wrong. */
    ask?: "take-off" | "remove"; takenOut?: boolean; sample?: string;
  } = $props();
  const { locale } = getWords(), w = pickSellingWords(locale), { inbox: news, studio } = pickMakerWords(locale);
  let row = $derived(extra);
  const work = $derived(workOn(row)), isNew = $derived(work === row), waits = $derived(work?.state === "waiting");
  const reads = $derived(closed === "gameOff"), ready = $derived(!reads && work !== null && !waits && unanswered(work) === null);
  const name = $derived(row.name ?? w.store.unnamed);
  const title = $derived(isNew && waits ? w.extra.waiting(name) : isNew && ready && row.state === "draft" ? w.extra.last : name);
  const parts = $derived(partsOf(row, w, locale)), change = $derived(row.change);
  const changed = $derived(change ? partsOf(change, w, locale).filter(({ part }) => change[part] !== row[part]) : []);
  const sold = $derived(row.sold ? w.store.sold(makeFormat({ language: locale }).number(row.sold)) : w.store.fresh);
  const store = $derived("/make/" + slug + "/store"), api = $derived("/api/make/" + slug + "/extras/" + row.id);

  let busy = $state(""), problem = $state(untrack(() => sample)), out = $state(untrack(() => takenOut));
  let heading = $state<HTMLElement>();
  let asksOut = $state(untrack(() => ask === "take-off")), asksRemove = $state(untrack(() => ask === "remove"));
  /** Says what to do, and shows what came of it. The reason it was sent back is the page's own. */
  async function act(action: "send" | "take-off" | "put-back") {
    if (busy) return;
    busy = action;
    problem = "";
    out = false;
    try {
      const shown = action === "send" && { shown: { ...work, code: row.code } };
      row = { ...await post<MyExtra>(api + "/state", { action, ...shown }, w.failed), why: row.why };
      out = action === "take-off";
    } catch (e) { problem = e instanceof Error ? e.message : w.failed; }
    busy = "";
    asksOut = false;
    if (!problem) await giveLostFocus(() => heading);
  }
  async function remove() {
    if (busy) return;
    busy = "remove";
    problem = "";
    try {
      await post(api, {}, w.failed, undefined, "DELETE");
      if (isNew) return visit(store);
      row = { ...row, change: null, why: null };
    } catch (e) { problem = e instanceof Error ? e.message : w.failed; }
    busy = "";
    asksRemove = false;
    if (!problem) await giveLostFocus(() => heading);
  }
</script>

{#snippet list(rows: readonly ReturnType<typeof partsOf>[number][])}
  {#each rows as { part, label, value } (part)}
    <div class="row" data-part={part}>
      <div class="group">
        <b>{label}</b>
        {#if part === "picture" && value}<img src={value} alt="" />
        {:else}<span class="hint">{value ?? (part === "picture" ? w.extra.none : w.state.draft)}</span>{/if}
      </div>
    </div>
  {/each}
{/snippet}

<section class="studio rk-solid" data-extra-screen data-listing={LOOKS[row.state][0]} data-change={change ? LOOKS[change.state][0] : "none"}
  data-state={busy ? "saving" : problem ? "failed" : "ready"}>
  <a href={resolve(inbox ? "/make/inbox" : store)}><Icon name="back" />{inbox ? news.title : w.store.title}</a>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{title}</h1>
    <div class="split start">
      <StatePill kind={LOOKS[row.state][1]} word={row.words} />
      {#if !isNew}<span class="hint">{sold}</span>{/if}
    </div>
  </div>
  {#if closed}<p class="panel" data-closed={closed}>{w.store[closed]}</p>{/if}
  {#if row.why && !waits}
    <div class="panel group" data-why><h2>{w.extra.sentBack}</h2><p>{row.why}</p></div>
  {/if}
  <div class="panel sheet">
    {#if row.code}
      <div class="row" data-part="code">
        <div class="group"><b>{w.extra.code}</b><span class="hint">{row.code}</span></div>
        <CopyButton text={row.code} />
      </div>
    {/if}
    {@render list(parts)}
  </div>
  {#if change}
    <div class="panel sheet" data-change-list>
      <div class="split"><h2>{w.extra.change}</h2><StatePill kind={LOOKS[change.state][1]} word={change.words} /></div>
      {@render list(changed)}
    </div>
  {/if}
  {#if waits}<p role="status">{w.extra.asked}</p>
  {:else if !reads}<p class="hint">{isNew ? w.extra.lastLine : w.extra.checked}</p>{/if}
  {#if problem}<FieldError text={problem} />{/if}
  <div class="group end">
    {#if ready}
      <Button state={busy === "send" ? "busy" : busy ? "disabled" : "rest"} onclick={() => act("send")}>{w.send}</Button>
    {:else if isNew && waits}
      <Button onclick={() => visit(store)}>{w.extra.toStore}</Button>
    {/if}
    {#if row.state === "off" && !reads}
      <Button variant="quiet" state={busy === "put-back" ? "busy" : busy ? "disabled" : "rest"} busyWord={studio.saving} onclick={() => act("put-back")}>{w.extra.on}</Button>
    {:else if !isNew && !reads}
      <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => asksOut = true}>{w.extra.off}</Button>
    {/if}
    {#if work && !reads}
      <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => asksRemove = true}>{isNew ? w.extra.remove : w.extra.removeChange}</Button>
    {/if}
  </div>
</section>
<ConfirmCard bind:open={asksOut} question={w.extra.offAsk(name)} line={w.extra.offLine(row.sold)} yes={w.extra.offYes} keep={w.extra.offNo}
  state={busy ? "busy" : "rest"} busyWord={studio.saving} onyes={() => act("take-off")} />
<ConfirmCard bind:open={asksRemove} question={(isNew ? w.extra.remove : w.extra.removeChange) + "?"} line={studio.lost} yes={isNew ? w.extra.remove : w.extra.removeChange}
  keep={studio.keep} danger state={busy ? "busy" : "rest"} busyWord={studio.saving} onyes={remove} />
{#if out}<Toast kind="undo" message={w.extra.offDone(name)} stays={takenOut} onundo={() => act("put-back")} ongone={() => out = false} />{/if}

<style>
  .start { justify-content: start; }
  .end { justify-items: start; }
  img { width: calc(1.6 * var(--target)); height: var(--target); object-fit: cover; border-radius: var(--radius-box); }
</style>
