<!-- One payment (staff.html #pay1, .dwon, .dlost, .frog): what was paid and by whom, where each part of it went, its dispute, and the name of who paid behind a why unless a dispute needs it.
     Reference: Xbox Game Pass tiles, with small labels over big answers. -->
<script lang="ts">
  import CopyButton from "../../../lib/ui/CopyButton.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import { accountAddress } from "../rooms/find.browser.ts";
  import type { PaymentView } from "../rooms/payments.browser.ts";
  import StaffPage from "../StaffPage.svelte";
  import { dayOf, dollars, monthOf } from "../views.ts";
  import WhoseIs, { type Sample as WhoseSample } from "./WhoseIs.svelte";

  let {
    view,
    onback,
    sample,
  }: { view: PaymentView; onback?: () => void; /** For the catalogue: how the why stands. */ sample?: WhoseSample } =
    $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    w = desk.payment;
  let asking = $state(false);
  const money = (cents: number) => dollars(cents, locale),
    day = (at: string) => dayOf(at, locale),
    named = (month: string) => monthOf(month + "-15", locale);
  const { studio, back, dispute, buyer } = $derived(view),
    maker = $derived(studio?.name ?? words.shell.left),
    waits = $derived(!back && (dispute?.state === "open" || dispute?.state === "answered"));
  const gets = $derived(
    !studio
      ? ""
      : back
        ? back.studio
          ? w.off(money(back.studio), named(back.month))
          : w.nothing
        : !studio.cents
          ? w.nothing
          : waits
            ? w.waits(money(studio.cents))
            : w.on(money(studio.cents), named(studio.month)),
  );
  const part = (cents: number) => (back ? w.nothing : waits ? w.waits(money(cents)) : money(cents));
  const parts = $derived([
    ...(view.tax ? [{ id: "tax", name: w.tax, says: money(view.tax) }] : []),
    { id: "fee", name: w.fee, says: money(view.fee) },
    ...(studio ? [{ id: "studio", name: w.gets(maker), says: gets }] : []),
    ...(view.pool === null ? [] : [{ id: "pool", name: w.pool, says: part(view.pool) }]),
    { id: "ruken", name: w.keeps, says: part(view.ruken) },
  ]);
  /** Whether they are here and their name is not. */
  const hidden = $derived(!!buyer && !buyer.name);
  const about = $derived(
    hidden
      ? (view.thing ? w.boughtOn : w.paidOn)(day(view.at))
      : (view.thing ? w.bought : w.paid)(buyer?.name ?? words.shell.left, day(view.at)),
  );
</script>

<StaffPage
  {onback}
  title={w.what(money(view.cents), view.thing ?? w.membership)}
  tab={w.title}
  over={dispute ? desk.disputes.title : desk.title}
  room="money"
  back={dispute ? "/staff/money/disputes/" + dispute.id : "/staff/money"}
  phase={asking ? "asking" : "ready"}
>
  <!-- The card with the whys is in this column, so what is around it is kept from the keys one by one. -->
  <div class="tiles">
    <div inert={asking}>
      <p>{[view.game, about].filter(Boolean).join(" · ")}</p>
      <p class="hint">{w.number(view.id)}</p>
    </div>
    {#if back}<p data-back={back.kind}>{w.refunded(day(back.at))}</p>{/if}
    <div inert={asking}>
      <Tile title={w.split}>
        <dl>
          {#each parts as { id, name, says } (id)}<div data-part={id}>
              <dt>{name}</dt>
              <dd>{says}</dd>
            </div>{/each}
        </dl>
        {#if view.aside && !back}<p class="hint">{desk.ruken.aside(money(view.cents - view.tax - view.fee))}</p>{/if}
      </Tile>
    </div>
    <div inert={asking}>
      <Tile title={w.theirs}>
        <p class="number">{view.number}</p>
        <CopyButton text={view.number} />
      </Tile>
    </div>
    {#if dispute}
      <div inert={asking}>
        <Tile title={w.dispute}>
          <p>{dispute.state === "open" ? desk.disputes.by(day(dispute.by)) : desk.disputes.states[dispute.state]}</p>
          <div><Row icon="flag" title={w.openDispute} href="/staff/money/disputes/{dispute.id}" /></div>
        </Tile>
      </div>
    {/if}
    <div inert={asking}>
      <Tile title={w.who}>
        <Row
          icon="you"
          title={hidden ? w.hidden : (buyer?.name ?? words.shell.left)}
          line={w.buyer}
          href={buyer?.id ? accountAddress(buyer.id) : undefined}
        />
        {#if view.thing && studio}<Row
            icon="business"
            title={maker}
            line={w.maker}
            href={view.opens && studio.name ? accountAddress(studio.id) : undefined}
          />{/if}
        {#if view.game}<Row icon="games" title={view.game} line={w.game} />{/if}
      </Tile>
    </div>
    {#if hidden && view.opens}<WhoseIs payment={view.id} law={view.law} {sample} blocked={false} bind:asking />{/if}
    {#if view.thing}<p class="hint">{w.noRefund}</p>{/if}
  </div>
</StaffPage>

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  p,
  dl,
  dd {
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
    font-weight: var(--weight-strong);
  }
  .number {
    overflow-wrap: anywhere;
  }
</style>
