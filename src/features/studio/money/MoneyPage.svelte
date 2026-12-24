<!-- Linktree and the App Store's Payments and reports, studio.html#money -->
<script lang="ts">
  import { tick } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import FailedState from "../../../lib/ui/FailedState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import StatTile from "../../../lib/ui/StatTile.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { MoneyPage, PaidPerson, StudioMoney } from "../../money/money.browser.ts";
  import { isEmpty, moneyFormat, moneyState, payCard, wayIn } from "./written.ts";
  import "../studio.css";

  let { page, visit = (path: string) => location.assign(path), pay = "", trying = false, onretry }: {
    /** Null when it didn't load. */
    page: MoneyPage | null; visit?: (path: string) => void;
    /** Where How you're paid is, once there is such a page. Without it nothing here offers a bank. */
    pay?: string;
    trying?: boolean; onretry?: () => void;
  } = $props();
  const { locale } = getWords(), w = pickMoneyWords(locale), f = moneyFormat(locale);
  /** How many statements are there before Older months is pressed. */
  const FIRST = 2;
  const older = new SvelteSet<string>();

  const own = $derived(page?.pay ?? null), studios = $derived(page?.studios ?? []), many = $derived(studios.length > 1), phase = $derived(moneyState(page));
  const off = $derived(own?.state === "off"), empty = $derived(!!page && (off || isEmpty(page))), young = $derived(page?.under18 ?? false);
  const card = $derived(page && !empty ? payCard(page, w, f) : null), canPay = $derived(pay && !off);
  /** What is owed, or the last pay when nothing newer is. */
  const mine = $derived.by(() => {
    if (!own || empty) return null;
    const { cents, coming, last, way } = own;
    if (cents > 0) return { label: coming ? w.page.coming(f.day(coming)) : w.page.waiting, cents, way: coming ? way : null };
    return last && { label: !last.on ? own.state === "in-flight" ? w.page.waiting : w.page.sent : (last.arrived ? w.page.paid : w.page.coming)(f.day(last.on)), cents: last.cents, way: last.way };
  });
  const name = (person: string | null) => person ?? w.statement.left;
  const under = ({ name: who, waits }: PaidPerson) => waits && (waits === "no-way" ? w.others.noWay : w.others.waits)(name(who));
  const said = ({ month, mine, paidOn }: StudioMoney["statements"][number]) =>
    mine === "paid" && paidOn ? w.statements.paid(f.monthYear(month), f.day(paidOn)) : w.statements[mine === "paid" ? "final" : mine](f.monthYear(month));
  /** Shows the rest of a studio's statements, and goes on at the first of them. */
  async function showOlder(event: MouseEvent, studio: string) {
    const list = (event.currentTarget as HTMLElement).closest("[data-statements]");
    older.add(studio);
    await tick();
    giveFocus(list?.querySelectorAll<HTMLElement>("li a")[FIRST]);
  }
  const lede = $derived.by(() => {
    if (!page) return "";
    return off ? w.page.off(f.round(page.leastCents)) : young ? w.page.young : w.page.line(f.round(page.leastCents));
  });
</script>

{#snippet asksOf(answered: boolean)}
  {@const asks = page?.asks.filter(ask => ask.answered === answered) ?? []}
  {#if asks.length}
    <div class="panel" data-asks={answered ? "answered" : "open"}>
      {#each asks as ask (ask.id)}<Row title={w.shares.wants(name(ask.name))} line={answered ? w.shares.oldStay : w.shares.wantsLine} />{/each}
    </div>
  {/if}
{/snippet}

{#snippet myTile()}{#if mine}<StatTile label={mine.label} value={f.price(mine.cents)} line={mine.way ? wayIn(mine.way, w) : undefined} />{/if}{/snippet}

{#snippet paidHow()}
  {#if canPay && own && !empty && own.state !== "no-way" && (own.way || !young)}
    <div class="panel group">
      <h2>{w.ways.title}</h2>
      <div class="line">
        <div>
          <strong>{own.state === "bank-no" && own.way?.kind === "bank" ? w.ways.said : own.way ? wayIn(own.way, w) : w.pay["no-way"].title}</strong>
          {#if own.way && own.state === "bank-no"}<p class="hint">{wayIn(own.way, w)}</p>{:else if own.way && !young}<p class="hint">{w.ways.here}</p>{/if}
        </div>
        <Button variant="quiet" onclick={() => visit(pay)}>{own.way ? w.ways.change : w.pay["no-way"].go}</Button>
      </div>
    </div>
  {/if}
{/snippet}

{#snippet sharesOf({ people, from, asked }: NonNullable<StudioMoney["shares"]>, yours: boolean)}
  {@const alone = yours && people.length === 1}
  <div class="panel group" data-shares={asked ? "asked" : alone ? "alone" : "shared"}>
    <svelte:element this={many ? "h3" : "h2"}>{w.shares.title}</svelte:element>
    <ul>
      {#each people as person, at (at)}
        {@const who = person.you ? w.shares.you : name(person.name)}
        <li class="line">
          <div>
            <span>{!from ? who : person.percent ? w.shares.row(who, f.percent(person.percent)) : w.shares.fresh(who)}</span>
            {#if under(person)}<p class="hint">{under(person)}</p>{/if}
          </div>
          <strong>{f.percent(from ? person.next : person.percent)}</strong>
        </li>
      {/each}
    </ul>
    {#if from}<p class="hint">{w.shares.soon(f.day(`${from}-01`))}</p>{:else if alone}<p class="hint">{w.shares.alone}</p>{:else if !asked}<p class="hint">{w.shares.agreed}</p>{/if}
    {#if asked}
      {#if asked.length}<p>{w.shares.asked(f.list(asked.map(name)))}</p>{/if}
      <p class="hint">{w.shares.oldStay}</p>
    {/if}
  </div>
{/snippet}

<section class="studio rk-solid" data-money="page" data-state={phase} data-pay={own?.state}>
  <div class="split">
    <a href={resolve("/studio")}><Icon name="back" />{w.studio}</a>
    {#if !many && studios[0]}<span class="hint">{name(studios[0].name)}</span>{/if}
  </div>
  <div class="group">
    <h1>{w.title}</h1>
    {#if own}<p class="hint">{lede}</p>{/if}
  </div>
  {#if !page}
    <FailedState title={w.failed} line={w.connection} {trying} {onretry} />
  {:else}
    {@render asksOf(false)}
    {#if empty}
      {@const add = canPay && !young && !own?.way}
      <EmptyState icon="coin" title={off ? w.pay.off.title : w.page.none} line={off ? w.pay.off.line : add ? `${w.page.noneLine} ${w.page.noneBank}` : w.page.noneLine}
        action={add ? w.pay["no-way"].go : undefined} onaction={() => visit(pay)} />
    {/if}
    {#if page.paused && !empty && !young}<p class="note"><Icon name="info" /><span>{w.page.paused}</span></p>{/if}
    {#if page.late}<p class="note" data-statement="late"><Icon name="info" /><span>{w.page.late(f.month(page.late))}</span></p>{/if}
    {#if own?.coming && !own.coming.endsWith("-15")}<p class="note"><Icon name="info" /><span>{w.page.moved(f.day(own.coming))}</span></p>{/if}
    {#if card}
      <div class="panel group" data-card>
        <h2>{card.title}</h2>
        <p>{card.line}</p>
        {#if card.go && canPay}<div><Button onclick={() => visit(pay)}>{card.go}</Button></div>{/if}
      </div>
    {/if}
    {#each own?.held ?? [] as held (held.id)}
      <div class="panel group" data-held>
        <h2>{w.held.title(f.price(held.cents))}</h2>
        <p>{w.held.why(held.says)}</p>
        {#if !young}<p class="hint">{w.held.line}</p>{/if}
      </div>
    {/each}
    {#if many}
      {#if mine}<div class="stats">{@render myTile()}</div>{/if}
      {@render paidHow()}
    {/if}
    {#each studios as studio (studio.id)}
      <div class="stack" data-studio>
        {#if many}<h2>{name(studio.name)}</h2>{/if}
        {#if !empty}
          <div class="group">
            <div class="stats">
              {#if !many}{@render myTile()}{/if}
              {#each studio.open as { month, cents, final } (month)}<StatTile label={w.page.soFar(f.month(month))} value={f.price(cents)} line={final ? w.page.final(f.day(final)) : undefined} />{/each}
              {#if studio.year}<StatTile label={w.page.year(name(studio.name))} value={f.price(studio.year.cents)} line={w.page.upTo(f.month(studio.year.upTo))} />{/if}
            </div>
            {#if studio.open.length}<p class="hint">{studio.open.some(({ final }) => !final) ? w.page.poolLate : w.page.poolLater}</p>{/if}
          </div>
        {/if}
        {#if studio.shares}{@render sharesOf(studio.shares, studio.yours)}{/if}
        {#if !many}{@render paidHow()}{/if}
        {#if !empty}
          <div class="panel group" data-statements>
            <svelte:element this={many ? "h3" : "h2"}>{w.statements.title}</svelte:element>
            {#if studio.statements.length}
              <ul>
                {#each older.has(studio.id) ? studio.statements : studio.statements.slice(0, FIRST) as statement (statement.id)}
                  <li class="line opens">
                    <span>{said(statement)}</span><strong>{f.price(statement.cents)}</strong>
                    <a href={resolve("/studio/money/statements/[statement=id]", { statement: statement.id })} aria-label={many ? w.statements.openOf(f.monthYear(statement.month), name(studio.name)) : w.statements.openOne(f.monthYear(statement.month))}>{w.statements.open}</a>
                  </li>
                {/each}
              </ul>
              {#if studio.statements.length > FIRST && !older.has(studio.id)}<div><Button variant="quiet" onclick={event => showOlder(event, studio.id)}>{w.statements.older}</Button></div>{/if}
            {:else}<p class="hint">{w.statements.none}</p>{/if}
          </div>
        {/if}
      </div>
    {/each}
    {@render asksOf(true)}
  {/if}
</section>

<style>
  .stats { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); }
  .stats > :global(.stat) { background: var(--felt-raised); }
  .panel :global(.button.quiet) { background: var(--felt); }
  h3 { margin: 0; font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text); }
  ul { display: grid; margin: 0; padding: 0; list-style: none; }
  .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: var(--space-2) var(--space-4); padding-block: var(--space-2); }
  .opens { grid-template-columns: minmax(0, 1fr) auto auto; }
  li + li { border-top: var(--thin-line) solid var(--wash); }
  .line strong { font-variant-numeric: tabular-nums; }
  li > strong { text-align: right; }
  .note { display: flex; gap: var(--space-2); }
</style>
