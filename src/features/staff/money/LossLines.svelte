<!-- Where the price of a disputed payment comes from when it goes back, place by place, and whose statement that changes. Both people see
     it before their yes, so the ask has it too. Once it is lost, the same lines say what was taken. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import type { Losing } from "../rooms/disputes.browser.ts";
  import { dollars, monthOf } from "../views.ts";

  let {
    losing,
    cents,
    lost = false,
  }: { losing: Losing; /** The whole price. */ cents: number; /** It was taken already. */ lost?: boolean } = $props();
  const { locale } = getWords(),
    w = pickMoneyDeskWords(locale).disputes,
    money = (cents: number) => dollars(cents, locale);
  const month = $derived(monthOf(losing.month + "-15", locale));
  const rows = $derived(
    [
      ...(losing.maker
        ? [{ id: "maker", place: w.places.maker(losing.maker.name ?? w.member, month), cents: losing.maker.cents }]
        : []),
      { id: "pool", place: w.places.pool(month), cents: losing.pool },
      ...(["later", "tax", "ruken", "costs"] as const).map(id => ({ id, place: w.places[id], cents: losing[id] })),
    ].filter(({ cents }) => cents),
  );
</script>

<div class="loss" data-loss>
  <p>{lost ? w.came(money(cents)) : w.from(money(cents))}</p>
  <dl>
    {#each rows as { id, place, cents } (id)}<div data-place={id}>
        <dt>{place}</dt>
        <dd>{money(cents)}</dd>
      </div>{/each}
  </dl>
  {#if losing.again}<p class="hint">{w.ownCost}</p>{/if}
  {#if !lost && (losing.maker || losing.pool)}<p class="hint">{w.later(month)}</p>{/if}
</div>

<style>
  .loss {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  p,
  dl,
  dd {
    margin: 0;
  }
  dl div {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-1) var(--space-3);
    padding: var(--space-2) 0;
    border-top: var(--thin-line) solid var(--wash);
    overflow-wrap: anywhere;
  }
  dt,
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
