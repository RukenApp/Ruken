<!-- Xbox Game Pass, studio.html#a-one and #retireq -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { post } from "./answers.ts";
  import { LOOKS, STEPS, workOn, type AwardParts, type MyAward, type Step } from "./awards.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import OwnerSaid from "./OwnerSaid.svelte";
  import SendBack from "./SendBack.svelte";
  import DeleteExtra from "./DeleteExtra.svelte";
  import { kept } from "../profiles/profiles.browser.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    visit = (path: string) => location.assign(path),
    slug,
    award,
    off = false,
    inbox = false,
    edits = false,
    ask,
    sample = "",
  }: {
    visit?: (path: string) => void;
    slug: string;
    award: MyAward;
    /** A game its maker took off can only be read here. */ off?: boolean;
    /** They came from the Studio inbox, so Back goes there. */ inbox?: boolean;
    /** They can edit, so an Owner says yes first. */ edits?: boolean;
    /** For the catalogue: a card that is open, and what went wrong. */ ask?: "retire" | "remove";
    sample?: string;
  } = $props();
  const { locale } = getWords(),
    all = pickSellingWords(locale),
    w = all.achievements,
    { inbox: news, studio, numbers } = pickMakerWords(locale);
  const percent = new Intl.NumberFormat(locale, { style: "percent" });
  let row = $derived(award);
  const work = $derived(workOn(row)),
    isNew = $derived(work === row),
    waits = $derived(work?.state === "waiting"),
    retired = $derived(row.state === "retired");
  const change = $derived(row.change),
    changed = $derived(STEPS.filter(part => change && change[part] !== row[part]));
  const share = $derived(
    row.percent === null
      ? w.fresh
      : row.percent === "few"
        ? together(numbers.few, w.have)
        : w.share(percent.format(row.percent / 100)),
  );
  const room = $derived("/make/" + slug + "/achievements"),
    api = $derived("/api/make/" + slug + "/achievements/" + row.id);
  const said = (parts: AwardParts, part: Step) =>
    part === "secret" ? (parts.secret ? w.isSecret : w.isShown) : (parts[part] ?? all.state.draft);

  const c = pickChangesWords(locale),
    asked = $derived(work?.ask ?? null),
    open = $derived(!!asked && !asked.back);
  let sendsBack = $state(false);
  let busy = $state(""),
    problem = $state(untrack(() => sample)),
    heading = $state<HTMLElement>(),
    asksRetire = $state(untrack(() => ask === "retire"));
  /** The reason it was sent back is the page's own. */
  async function act(action: "send" | "retire") {
    if (busy) return;
    busy = action;
    problem = "";
    try {
      const shown = action === "send" && { shown: { ...work, code: row.code } };
      row = {
        ...(await post<MyAward>(api + "/state", { action, ...shown }, all.failed)),
        why: action === "send" ? row.why : null,
      };
    } catch (e) {
      problem = e instanceof Error ? e.message : all.failed;
    }
    busy = "";
    asksRetire = false;
    if (!problem) await giveLostFocus(() => heading);
  }
  async function gone() {
    if (isNew) return visit(room);
    row = { ...row, change: null, why: null };
    await giveLostFocus(() => heading);
  }
</script>

{#snippet list(parts: AwardParts, rows: readonly Step[], changes: boolean)}
  {#each rows as part (part)}
    <div class="row" data-part={part}>
      <div class="group"><b>{w.rows[part]}</b><span class="hint">{said(parts, part)}</span></div>
      {#if changes}<a
          class="act"
          href={resolve(`${room}/${row.id}/${part}${inbox ? "?inbox" : ""}`)}
          aria-label={all.change + " " + w.rows[part]}
        >
          {all.change}
        </a>{/if}
    </div>
  {/each}
{/snippet}

<RoomTop href={inbox ? kept("/make/inbox") : room} label={inbox ? news.title : w.title} />
<section
  class="studio rk-solid"
  data-achievement-screen
  data-listing={LOOKS[row.state][0]}
  data-change={change ? LOOKS[change.state][0] : "none"}
  data-state={busy ? "saving" : problem ? "failed" : "ready"}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{isNew && waits ? w.waiting(row.name) : row.name}</h1>
    <!-- One that waits says so in its heading. -->
    {#if !(isNew && waits)}
      <div class="split start">
        <StatePill kind={LOOKS[row.state][1]} word={row.words} />
        {#if !isNew && (!retired || row.percent !== null)}<span class="hint">{share}</span>{/if}
      </div>
    {/if}
  </div>
  {#if off}<p class="panel" data-closed>{w.gameOff}</p>{/if}
  {#if row.why && !waits}
    <div class="panel group" data-why>
      <h2>{all.extra.sentBack}</h2>
      <p>{row.why}</p>
    </div>
  {/if}
  <OwnerSaid asked={asked && { edits, ask: asked }} />
  <div class="panel sheet">
    {@render list(row, STEPS, !retired && !off && !(edits && waits))}
    {#if !retired}
      <div class="row" data-part="code">
        <div class="group"><b>{w.rows.code}</b><span class="hint">{row.code}</span></div>
        {#if row.codeFixed}<CopyButton label={all.copy} text={row.code} />{/if}
      </div>
    {/if}
  </div>
  {#if change}
    <div class="panel sheet" data-change-list>
      <div class="split">
        <h2>{all.extra.change}</h2>
        <StatePill kind={LOOKS[change.state][1]} word={change.words} />
      </div>
      {@render list(change, changed, false)}
    </div>
  {/if}
  {#if waits}<p role="status">{w.asked}</p>
  {:else if open && edits}<p role="status">{c.mine.awardAsked}</p>
  {:else if retired || !off}<p class="hint">{retired ? w.kept : w.checked}</p>{/if}
  {#if problem}<FieldError text={problem} />{/if}
  <div class="group end">
    {#if !off && work && !waits && work.how !== null && !(open && edits)}
      <Button state={busy === "send" ? "busy" : busy ? "disabled" : "rest"} onclick={() => act("send")}>
        {edits ? (asked ? c.mine.again : c.mine.ask) : open ? c.page.yes : all.send}
      </Button>
      {#if open}<Button variant="quiet" state={busy ? "disabled" : "rest"} onclick={() => (sendsBack = true)}>
          {c.page.no(asked!.by)}
        </Button>{/if}
    {:else if isNew && waits}
      <Button onclick={() => visit(room)}>{w.toRoom}</Button>
    {/if}
    {#if !off && work && !(edits && waits)}<DeleteExtra
        {slug}
        id={row.id}
        what="achievements"
        change={!isNew}
        off={!!busy}
        ask={ask === "remove"}
        ongone={gone}
      />{/if}
    {#if !off && row.state === "live" && !edits}
      <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => (asksRetire = true)}>
        {w.retire}
      </Button>
    {/if}
  </div>
</section>
<SendBack bind:open={sendsBack} {slug} award={row.id} by={asked?.by ?? null} onback={() => visit("/make?back")} />
<ConfirmCard
  bind:open={asksRetire}
  question={w.retireAsk(row.name)}
  line={w.retireLine + (change ? " " + w.retireChange : "")}
  yes={w.retireYes}
  keep={w.retireNo}
  danger
  state={busy ? "busy" : "rest"}
  busyWord={studio.saving}
  onyes={() => act("retire")}
/>

<style>
  .start {
    justify-content: start;
  }
  .end {
    justify-items: start;
  }
</style>
