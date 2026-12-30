<!-- The accounts a hold was for: when each was made, how long it played and what it brought. It names nobody, so whoever says yes sees what they agree to. Reference: the App Store's
     Payments and reports, whose lines open. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import type { HeldAccount, HeldBehind } from "../rooms/asks.browser.ts";
  import { dayOf, dollars, hoursOf } from "../views.ts";

  let { accounts, pay }: { /** None when it was a whole share. */ accounts: HeldAccount[]; pay?: HeldBehind["pay"] } =
    $props();
  const { locale } = getWords(),
    { hold: w, plays } = pickMoneyDeskWords(locale);
</script>

{#if pay}
  <details data-accounts>
    <summary>{w.players(pay.players.length)}</summary>
    <ul>
      {#each pay.players as { made, came, cents }, at (at)}<li>
          {plays.made(dayOf(made, locale))}{#if came}
            · {w.came(dayOf(came, locale))}{/if} · {dollars(cents, locale)}
        </li>{/each}
    </ul>
  </details>
{:else if accounts.length}
  <details data-accounts>
    <summary>{w.from(accounts.length)}</summary>
    <ul>
      {#each accounts as { made, seconds, cents }, at (at)}<li>
          {plays.made(dayOf(made, locale))} · {plays.hours(hoursOf(seconds))} · {plays.brought(dollars(cents, locale))}
        </li>{/each}
    </ul>
  </details>
{:else}<p data-accounts>{w.from(0)}</p>{/if}

<style>
  p,
  ul {
    margin: 0;
  }
  summary {
    display: flex;
    align-items: center;
    min-height: var(--target-small);
    cursor: pointer;
    text-decoration: underline;
  }
  ul {
    display: grid;
    gap: var(--space-1);
    padding: 0;
    list-style: none;
    color: var(--sage);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }
</style>
