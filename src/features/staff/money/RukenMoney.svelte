<!-- Ruken's money (staff.html #rmoney, .year): what came in, what Ruken keeps and what makers are owed, for last month, this month or
     the year so far, then where all of it went, and the way to the other money rooms. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Chips from "../../../lib/ui/Chips.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import StatTile from "../../../lib/ui/StatTile.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import type { CashOutRow } from "../rooms/cash-out.browser.ts";
  import type { CloseRow } from "../rooms/close.browser.ts";
  import type { DisputesRow } from "../rooms/disputes.browser.ts";
  import type { FixRow } from "../rooms/fixes.browser.ts";
  import type { HoldsRow } from "../rooms/holds.browser.ts";
  import type { MoneySpan, MoneyView } from "../rooms/money.browser.ts";
  import type { PaydayRow } from "../rooms/payday.browser.ts";
  import type { WhoPaidRow } from "../rooms/who-paid.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf } from "../views.ts";

  let {
    view,
    close = null,
    disputes = null,
    fix = null,
    payday = null,
    held = null,
    people = null,
    questions = null,
    cashOut = null,
    onback,
    sample,
  }: {
    view: MoneyView;
    /** The month to close next, once there is one. */ close?: CloseRow | null;
    /** Null while nobody ever paid. */ disputes?: DisputesRow | null;
    /** The same. */ fix?: FixRow | null;
    /** The same. */ payday?: PaydayRow | null;
    /** Null for someone who can't open that room, too. */ held?: HoldsRow | null;
    /** Null while no month is final. */ people?: WhoPaidRow | null;
    /** How many wait for an answer. Null while nobody ever paid. */ questions?: number | null;
    /** Null while nobody ever paid. */ cashOut?: CashOutRow | null;
    onback?: () => void;
    /** For the catalogue: the span that is open. */ sample?: number;
  } = $props();
  const { locale } = getWords(),
    desk = pickMoneyDeskWords(locale),
    w = desk.ruken;
  let picked = $state(untrack(() => String(sample ?? 0)));
  const span = $derived(view.spans[Number(picked)]);
  const money = (cents: number) => dollars(cents, locale);
  /** A month is only text, so it is given a day in its middle, which is in that month everywhere. */
  const middle = (month: string) => new Date(month + "-15T12:00:00Z");
  const named = new Intl.DateTimeFormat(locale, { month: "long" }),
    dated = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const chips = $derived(
    view.spans.map((one, at) => ({
      value: String(at),
      label: "month" in one ? named.format(middle(one.month)) : w.year,
    })),
  );
  function when(one: MoneySpan) {
    if (!("month" in one)) return dated.formatRange(middle(one.from), middle(one.to));
    const month = dated.format(middle(one.month));
    return one.state === "final" && one.finalOn
      ? w.state.final(month, dayOf(one.finalOn, locale))
      : w.state[one.state === "open" ? "open" : "closed"](month);
  }
  const owedLine = (one: MoneySpan) =>
    "month" in one
      ? one.paidOn
        ? w.paidOn(dayOf(one.paidOn, locale))
        : undefined
      : w.soFar(money(one.paid), money(one.still));
  const parts = $derived(
    span
      ? [
          { id: "makers", name: w.makers, cents: span.makers },
          { id: "own", name: w.own, cents: span.ruken },
          { id: "fees", name: w.fees, cents: span.fees },
          ...(["costs", "again", "fixed"] as const)
            .filter(id => span[id])
            .map(id => ({ id, name: w[id], cents: span[id] })),
        ]
      : [],
  );
  /** Each only when there is some of it, and none is taken off another. */
  const given = $derived(
    span
      ? (["back", "turned", "disputed", "earlier"] as const).filter(id => span[id]).map(id => w[id](money(span[id])))
      : [],
  );
  const notes = $derived(
    span
      ? (["aside", "split", "freed", ...("month" in span ? (["onward", "brought"] as const) : [])] as const)
          .filter(id => span[id])
          .map(id => w[id](money(span[id])))
      : [],
  );
  const closeLine = ({ state, day }: CloseRow) =>
    state === "yours"
      ? w.lines.yours
      : state === "waits"
        ? w.lines.asked
        : state === "due" || !day
          ? w.lines.due
          : state === "early"
            ? w.lines.early(dayOf(day, locale))
            : w.lines.closed(dayOf(day, locale));
  const disputesLine = ({ n, ask }: DisputesRow) =>
    ask === "yours" ? w.lines.yours : n ? w.lines.disputes(n) : w.lines[ask ?? "none"];
  const paydayLine = ({ ask, state, month, n, all }: PaydayRow) =>
    ask
      ? w.lines[ask]
      : state === "not-yet"
        ? desk.payday.notYet(monthOf(month + "-15", locale))
        : state === "ready"
          ? w.lines.start
          : state === "approved" || state === "sending"
            ? desk.payday.sending(n, all)
            : state === "short"
              ? desk.payday.short
              : state === "stopped"
                ? desk.payday.stopped
                : desk.payday.done;
  const heldLine = ({ n, cents, ask }: HoldsRow) =>
    ask === "yours" || !n ? w.lines[ask ?? "none"] : w.lines.held(n, money(cents));
  const percent = $derived(new Intl.NumberFormat(locale, { style: "percent" }).format((span?.percent ?? 0) / 100));
</script>

<StaffPage {onback} title={desk.title} room="money" back="/staff/desk" phase={span ? "ready" : "empty"}>
  {#if span}
    <p data-when>{when(span)}</p>
    <Chips
      label={desk.title}
      {chips}
      bind:value={
        () => [picked],
        ([value]) => {
          if (value) picked = value;
        }
      }
      onpick={() => {}}
    />
    <div class="stats">
      <StatTile label={w.in} value={money(span.in)} />
      <StatTile label={w.keeps} value={money(span.ruken)} line={w.keepsLine} />
      <StatTile label={w.owed} value={money(span.owed)} line={owedLine(span)} />
    </div>
    <Tile title={w.went}>
      <!-- The list under it says the same in numbers. A part below zero has no width. -->
      <div class="bar" aria-hidden="true">
        {#each parts as { id, cents } (id)}{#if cents > 0}<i class={id} style:flex-grow={cents}></i>{/if}{/each}
      </div>
      <ul>
        {#each parts as { id, name, cents } (id)}<li data-part={id}>
            <i class={id} aria-hidden="true"></i>{name}
            {money(cents)}
          </li>{/each}
      </ul>
      <dl>
        <div>
          <dt>{w.memberships}</dt>
          <dd>{money(span.memberships)} · {w.half}</dd>
        </div>
        <div>
          <dt>{w.extras(span.sold)}</dt>
          <dd>{money(span.extras)} · {w.share(percent)}</dd>
        </div>
        {#if given.length}<div>
            <dt>{w.given}</dt>
            <dd>{given.join(" · ")}</dd>
          </div>{/if}
      </dl>
      {#each notes as note (note)}<p class="hint">{note}</p>{/each}
    </Tile>
  {:else}
    <EmptyState icon="coin" title={w.none} line={w.noneLine} />
  {/if}
  <!-- Each money room there is to open adds its row here. -->
  {#if close || disputes || fix || payday || held || people || questions !== null || cashOut}
    <Tile title={pickStaffWords(locale).shell.rooms}>
      <div>
        {#if close}<Row
            icon="bars"
            title={w.rooms.close(monthOf(close.month + "-15", locale))}
            line={closeLine(close)}
            href="/staff/money/close"
            fresh={close.state === "yours" || close.state === "due"}
          />{/if}
        {#if disputes}<Row
            icon="flag"
            title={w.rooms.disputes}
            line={disputesLine(disputes)}
            href="/staff/money/disputes"
            fresh={disputes.ask === "yours" || disputes.n > 0}
          />{/if}
        {#if fix}<Row
            icon="edit"
            title={w.rooms.fix}
            line={w.lines[fix.ask ?? "none"]}
            href="/staff/money/fix"
            fresh={fix.ask === "yours"}
          />{/if}
        {#if payday}<Row
            icon="coin"
            title={payday.day ? w.rooms.payday(dayOf(payday.day, locale)) : desk.payday.name}
            line={paydayLine(payday)}
            href="/staff/money/payday"
            fresh={payday.ask === "yours" || payday.state === "ready"}
          />{/if}
        {#if held}<Row
            icon="lock"
            title={w.rooms.held}
            line={heldLine(held)}
            href="/staff/money-held"
            fresh={held.ask === "yours"}
          />{/if}
        {#if people}<Row
            icon="you"
            title={w.rooms.people}
            line={people.n ? w.lines.cant(people.n, money(people.cents)) : desk.who.all}
            href="/staff/money/people"
          />{/if}
        {#if questions !== null}<Row
            icon="help"
            title={w.rooms.questions}
            line={questions ? w.lines.questions(questions) : w.lines.none}
            href="/staff/money/questions"
            fresh={questions > 0}
          />{/if}
        {#if cashOut}<Row
            icon="bag"
            title={w.rooms.cashOut}
            line={cashOut.ask ? w.lines[cashOut.ask] : w.lines.ready(money(cashOut.ready))}
            href="/staff/money/cash-out"
            fresh={cashOut.ask === "yours"}
          />{/if}
      </div>
    </Tile>
  {/if}
</StaffPage>

<style>
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: var(--space-3);
  }
  .stats :global(.stat) {
    background: var(--felt-raised);
  }
  .bar {
    display: flex;
    gap: var(--line);
    height: var(--space-3);
    overflow: hidden;
    border-radius: var(--radius-chip);
    background: var(--felt-deep);
  }
  .bar i {
    flex-basis: 0;
    min-width: var(--line);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-sm);
  }
  li {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  li i {
    flex: none;
    width: var(--dot-small);
    height: var(--dot-small);
    border-radius: var(--radius-round);
  }
  .makers {
    background: var(--pay-light);
  }
  .own {
    background: var(--lilac);
  }
  .fees {
    background: var(--past);
  }
  .costs {
    background: var(--coral);
  }
  .again {
    background: var(--coral-light);
  }
  .fixed {
    background: var(--sage);
  }
  dl {
    display: grid;
    margin: 0;
  }
  dl div {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-3) 0;
    border-top: var(--thin-line) solid var(--wash);
  }
  dt,
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0;
    font-weight: var(--weight-strong);
  }
</style>
