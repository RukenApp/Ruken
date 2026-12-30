<!-- Xbox Game Pass, studio.html#x-one, #x-more and #xoutq -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { post } from "./answers.ts";
  import DeleteExtra from "./DeleteExtra.svelte";
  import { LOOKS, partsOf, QUESTIONS, soldLine, unanswered, workOn, type Closed, type MyExtra } from "./extras.ts";
  import { kept } from "../profiles/profiles.browser.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    visit = (path: string) => location.assign(path),
    slug,
    extra,
    yours,
    closed = null,
    inbox = false,
    ask,
    takenOut = false,
    sample = "",
  }: {
    visit?: (path: string) => void;
    slug: string;
    extra: MyExtra;
    /** What it made its maker, in cents. */ yours?: number;
    /** A game its maker took off can only be read here. */ closed?: Closed;
    /** They came from the Studio inbox, so Back goes there. */ inbox?: boolean;
    /** For the catalogue: a card that is open, the note after taking it out, and what went wrong. */
    ask?: "take-off" | "remove";
    takenOut?: boolean;
    sample?: string;
  } = $props();
  const { locale } = getWords(),
    w = pickSellingWords(locale),
    { inbox: news, studio } = pickMakerWords(locale);
  let row = $derived(extra);
  const work = $derived(workOn(row)),
    isNew = $derived(work === row),
    waits = $derived(work?.state === "waiting");
  const reads = $derived(closed === "gameOff"),
    ready = $derived(!reads && work !== null && !waits && unanswered(work) === null);
  /** The last question about a new one. One that came back once has its reason and its own Back instead. */
  const asking = $derived(!reads && isNew && row.state === "draft" && !row.why);
  const name = $derived(row.name ?? w.store.unnamed);
  const title = $derived(isNew && waits ? w.extra.waiting(name) : asking ? w.extra.last : name);
  const parts = $derived(partsOf(row, w, locale)),
    change = $derived(row.change);
  const changed = $derived(change ? partsOf(change, w, locale).filter(({ part }) => change[part] !== row[part]) : []);
  const sold = $derived(soldLine(row.sold, yours, w, locale));
  const store = $derived("/make/" + slug + "/store"),
    api = $derived("/api/make/" + slug + "/extras/" + row.id);

  let busy = $state(""),
    problem = $state(untrack(() => sample)),
    out = $state(untrack(() => takenOut));
  let heading = $state<HTMLElement>(),
    foot = $state<HTMLElement>();
  let asksOut = $state(untrack(() => ask === "take-off"));
  /** Says what to do, and shows what came of it. The reason it was sent back is the page's own. */
  async function act(action: "send" | "take-off" | "put-back") {
    if (busy) return;
    busy = action;
    problem = "";
    out = false;
    try {
      const shown = action === "send" && { shown: { ...work, code: row.code } };
      row = { ...(await post<MyExtra>(api + "/state", { action, ...shown }, w.failed)), why: row.why };
      out = action === "take-off";
    } catch (e) {
      problem = e instanceof Error ? e.message : w.failed;
    }
    busy = "";
    asksOut = false;
    // Putting it back is where taking it out was, with the note that says it is out.
    if (!problem) await giveLostFocus(() => (out ? foot?.querySelector<HTMLElement>(":scope > button") : heading));
  }
  function gone() {
    if (isNew) visit(store);
    else row = { ...row, change: null, why: null };
    void giveLostFocus(() => heading);
  }
</script>

{#snippet list(rows: readonly ReturnType<typeof partsOf>[number][], changes = true)}
  {#each rows as { part, step, label, value } (part)}
    <div class="row" data-part={part}>
      <div class="group">
        <b>{label}</b>
        {#if part === "picture" && value}<img src={value} alt="" />
        {:else}<span class="hint">{value ?? (part === "picture" ? w.extra.none : w.state.draft)}</span>{/if}
      </div>
      {#if changes && !reads}<a
          class="act"
          href={resolve(`${store}/${row.id}/${step}?onechange${inbox ? "&inbox" : ""}`)}
          aria-label={w.change + " " + label}
        >
          {w.change}
        </a>{/if}
    </div>
  {/each}
{/snippet}

{#if asking}
  <RoomTop label={w.store.add}>
    {#snippet buttons()}<Button variant="plain" onclick={() => visit(store)}>{w.later}</Button>{/snippet}
  </RoomTop>
{:else}
  <RoomTop href={inbox ? kept("/make/inbox") : store} label={inbox ? news.title : w.store.title} />
{/if}
<section
  class="studio rk-solid"
  data-extra-screen
  data-listing={LOOKS[row.state][0]}
  data-change={change ? LOOKS[change.state][0] : "none"}
  data-state={busy ? "saving" : problem ? "failed" : "ready"}
>
  {#if asking}
    <ProgressBar value={1} label={w.step(QUESTIONS, QUESTIONS)} />
    <strong>{w.step(QUESTIONS, QUESTIONS)}</strong>
  {/if}
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{title}</h1>
    <!-- With every question answered, all that is left is the button. One that waits says so in its heading. -->
    {#if !(asking && ready) && !(isNew && waits)}
      <div class="split start">
        <StatePill kind={LOOKS[row.state][1]} word={row.words} />
        {#if !isNew}<span class="hint">{sold}</span>{/if}
      </div>
    {/if}
  </div>
  {#if closed}<p class="panel" data-closed={closed}>{w.store[closed]}</p>{/if}
  {#if row.why && !waits}
    <div class="panel group" data-why>
      <h2>{w.extra.sentBack}</h2>
      <p>{row.why}</p>
    </div>
  {/if}
  <div class="panel sheet">
    {@render list(parts)}
    {#if row.code}
      <div class="row" data-part="code">
        <div class="group"><b>{w.achievements.rows.code}</b><span class="hint">{row.code}</span></div>
        <CopyButton label={w.copy} text={row.code} />
      </div>
    {/if}
  </div>
  {#if change}
    <div class="panel sheet" data-change-list>
      <div class="split">
        <h2>{w.extra.change}</h2>
        <StatePill kind={LOOKS[change.state][1]} word={change.words} />
      </div>
      {@render list(changed, false)}
    </div>
  {/if}
  {#if waits}<p role="status">{w.extra.asked}</p>
  {:else if !reads}<p class="hint">{isNew ? w.extra.lastLine : w.extra.checked}</p>{/if}
  {#if problem && !asking}<FieldError text={problem} />{/if}
  {#if ready}
    <div class="split" class:foot={asking}>
      {#if problem && asking}<FieldError text={problem} />{/if}
      {#if asking}<Button
          variant="quiet"
          state={busy ? "disabled" : "rest"}
          onclick={() => visit(store + "/" + row.id + "/price")}
        >
          {w.back}
        </Button>{/if}
      <Button state={busy === "send" ? "busy" : busy ? "disabled" : "rest"} onclick={() => act("send")}>
        {w.send}
      </Button>
    </div>
  {:else if isNew && waits}
    <div class="split"><Button onclick={() => visit(store)}>{w.extra.toStore}</Button></div>
  {/if}
  {#if !reads}
    <div class="group end" bind:this={foot}>
      {#if row.state === "off"}
        {#if out}<Toast
            kind="undo"
            message={w.extra.offDone(name)}
            stays={takenOut}
            onundo={() => act("put-back")}
            ongone={() => (out = false)}
          />{/if}
        <Button
          variant="quiet"
          state={busy === "put-back" ? "busy" : busy ? "disabled" : "rest"}
          busyWord={studio.saving}
          onclick={() => act("put-back")}
        >
          {w.extra.on}
        </Button>
      {:else if !isNew}
        <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => (asksOut = true)}>
          {w.extra.off}
        </Button>
      {/if}
      {#if work}<DeleteExtra
          {slug}
          id={row.id}
          change={!isNew}
          off={!!busy}
          ask={ask === "remove"}
          ongone={gone}
        />{/if}
    </div>
  {/if}
</section>
<ConfirmCard
  bind:open={asksOut}
  question={w.extra.offAsk(name)}
  line={w.extra.offLine(row.sold)}
  yes={w.extra.offYes}
  keep={w.extra.offNo}
  state={busy ? "busy" : "rest"}
  busyWord={studio.saving}
  onyes={() => act("take-off")}
/>

<style>
  .start {
    justify-content: start;
  }
  .end {
    justify-items: start;
  }
  /* In its place in the page: over it, it would cover a Change, and a gamepad would not reach Undo. */
  .end > :global(.toast) {
    position: static;
    transform: none;
    max-width: 100%;
  }
  img {
    width: calc(1.6 * var(--target));
    height: var(--target);
    object-fit: cover;
    border-radius: var(--radius-box);
  }
</style>
