<!-- Refunds and disputes (staff.html #disputes): what a bank asks back and until when to answer, what the bank has, what ended lately, and
     the membership refunds of this month and the last. Reference: Xbox Game Pass tiles and rows. -->
<script lang="ts">
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import type { DisputeRow, DisputesView } from "../rooms/disputes.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf } from "../views.ts";

  let { view, onback }: { view: DisputesView; onback?: () => void } = $props();
  const { locale } = getWords(),
    desk = pickMoneyDeskWords(locale),
    w = desk.disputes,
    left = pickStaffWords(locale).shell.left;
  const money = (cents: number) => dollars(cents, locale),
    names = new Intl.ListFormat(locale);
  const ended = $derived(view.rows.filter(({ state }) => state === "won" || state === "lost")),
    waiting = $derived(view.rows.filter(one => !ended.includes(one)));
  const lineOf = ({ state, by, ask, giving, endedAt }: DisputeRow) =>
    ask
      ? desk.ruken.lines[ask]
      : giving && state === "answered"
        ? w.giving
        : [
            w.states[state],
            state === "open"
              ? w.by(dayOf(by, locale))
              : endedAt && state !== "answered"
                ? w.endedOn(dayOf(endedAt, locale))
                : "",
          ]
            .filter(Boolean)
            .join(" · ");
</script>

{#snippet rows(all: DisputeRow[])}
  <div>
    {#each all as one (one.id)}
      <Row
        icon="flag"
        title={w.one(one.name ?? left, money(one.cents), one.thing ?? w.membership)}
        line={lineOf(one)}
        href="/staff/money/disputes/{one.id}"
        fresh={one.ask === "yours" || (one.state === "open" && !one.ask)}
      />
    {/each}
  </div>
{/snippet}

<StaffPage {onback} title={w.title} over={desk.title} room="money" back="/staff/money" phase="ready">
  <p>{w.line}</p>
  <!-- When Coinflow didn't list them all, nobody is told that there are none. -->
  {#if waiting.length}
    <Tile title={w.toAnswer}>{@render rows(waiting)}</Tile>
  {:else if view.sure && !view.coming.length}
    <EmptyState icon="flag" title={w.none} line={w.noneLine} />
  {/if}
  {#if view.coming.length || !view.sure}
    <Tile title={w.coming}>
      {#if view.coming.length}
        <p class="hint">{w.waits}</p>
        <div>
          {#each view.coming as { cents, by }, i (i)}<Row
              icon="clock"
              title={money(cents)}
              line={w.by(dayOf(by, locale))}
            />{/each}
        </div>
      {/if}
      {#if !view.sure}<p>{w.notSure}</p>{/if}
    </Tile>
  {/if}
  {#if ended.length}<Tile title={w.lately}>{@render rows(ended)}</Tile>{/if}
  {#each view.refunds as { month, n, cents, by } (month)}
    <Tile title={w.refunds(monthOf(month + "-15", locale))}>
      <p>
        {n
          ? [w.refunded(n), money(cents), by.length ? w.refundedBy(names.format(by.map(name => name ?? left))) : ""]
              .filter(Boolean)
              .join(" · ")
          : w.noRefunds}
      </p>
    </Tile>
  {/each}
  {#if view.asks.length}
    <!-- The Desk has the ask itself, with its yes and its no. -->
    <Tile title={w.seconds}>
      <div>
        {#each view.asks as ask (ask.id)}<Row
            icon="card"
            title={w.second(ask.about.name ?? left)}
            line={w.secondLine(ask.by ?? left)}
            href="/staff/desk"
            fresh
          />{/each}
      </div>
    </Tile>
  {/if}
</StaffPage>

<style>
  p {
    margin: 0;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
