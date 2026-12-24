<!-- What a check of a month took as known: what Coinflow holds and what our books say, the money that waits, and each payout nobody can
     explain, with what it counts as. Both people see it before the second yes, so the ask has it too. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import type { MonthSeen } from "../rooms/close.browser.ts";
  import { dollars } from "../views.ts";

  let { seen, agrees = true }: { seen: MonthSeen; /** Its check found nothing that differs. */ agrees?: boolean } = $props();
  const { locale } = getWords(), w = pickMoneyDeskWords(locale).close, f = w.fine, left = pickStaffWords(locale).shell.left;
  const money = (cents: number) => dollars(cents, locale);
  const lines = $derived.by(() => {
    const { payouts, waitingCents, waitingBackCents, goneCents, backCents } = seen, all: { says: string; id?: string }[] = [];
    if (waitingCents) all.push({ says: f.fee(money(waitingCents)) });
    if (waitingBackCents) all.push({ says: f.back(money(waitingBackCents)) });
    if (!payouts) {
      if (goneCents) all.push({ says: f.allGone(money(goneCents)) });
      if (backCents) all.push({ says: f.allBack(money(backCents)) });
      if (goneCents || backCents) all.push({ says: f.which });
      return all;
    }
    for (const { id, name, own, cents, did } of payouts) all.push({ says: f[did === "gone" ? "gone" : "cameBack"](money(cents), own ? f.ruken : name ?? left), id });
    // What is over is fees: a payout that left took one, and one that is back may have brought its own.
    const fees = (did: "gone" | "back", cents: number) => cents - payouts.reduce((sum, one) => one.did === did ? sum + one.cents : sum, 0);
    if (fees("gone", goneCents)) all.push({ says: f.goneFees(money(fees("gone", goneCents))) });
    if (fees("back", backCents)) all.push({ says: f.backFees(money(fees("back", backCents))) });
    return all;
  });
</script>

<div class="seen" data-seen>
  <p>{w.holds(money(seen.theirsCents))}</p>
  <p>{w.should(money(seen.oursCents))}</p>
  {#if lines.length}
    <h3>{f.title}</h3>
    <ul>{#each lines as { says, id }, i (i)}<li>{says}{#if id}<small>{f.number(id)}</small>{/if}</li>{/each}</ul>
  {:else if agrees}
    <p>{f.none}</p>
  {/if}
</div>

<style>
  .seen { display: grid; gap: var(--space-2); min-width: 0; }
  p { margin: 0; }
  h3 { margin: var(--space-2) 0 0; font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); }
  ul { display: grid; margin: 0; padding: 0; list-style: none; }
  li { display: grid; gap: var(--space-1); padding: var(--space-2) 0; border-top: var(--thin-line) solid var(--wash); overflow-wrap: anywhere; }
  small { color: var(--sage); }
</style>
