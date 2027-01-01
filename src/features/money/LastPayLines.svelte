<!-- What "Delete my account" says about someone's last pay, in place of the card's own first line, and Settings while the 14 days run.
     Reference: the card it is on (SettingsScreen). -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickMoneyPageWords } from "../../lib/words/moneypages/index.ts";
  import { lastPayLines, type LastPay } from "./last-pay.ts";

  let {
    lastPay,
    day,
    asked = false,
    onfirst,
  }: {
    lastPay: LastPay;
    /** When the 14 days end, as the card writes it. */ day: string;
    /** The 14 days run already. */ asked?: boolean;
    /** Goes to what they can do first. */ onfirst?: (path: string) => void;
  } = $props();
  const words = getWords(),
    money = pickMoneyPageWords(words.locale),
    w = money.leaving,
    format = makeFormat({ language: words.locale });
  const settings = pickSettingsWords(words.locale);
  const goes = $derived(`${settings.goes(day)} ${settings.lost}`);
  const presses: Partial<Record<LastPay["way"], { text: string; path: string }>> = {
    none: { text: w.add, path: "/studio/money/pay" },
    tax: { text: w.tax, path: "/studio/money/tax" },
    confirm: { text: w.yours, path: "/studio/money/pay" },
    check: { text: w.check, path: "/studio/money/pay" },
  };
  const press = $derived(asked ? undefined : presses[lastPay.way]);
</script>

<div class="lines">
  {#each lastPayLines(lastPay, day, goes, cents => format.price(cents, money.currency), w, asked) as line (line)}<p>
      {line}
    </p>{/each}
  {#if press && onfirst}<Button wide variant="quiet" onclick={() => onfirst(press.path)}>{press.text}</Button>{/if}
</div>

<style>
  .lines {
    display: grid;
    gap: var(--space-2);
  }
  p {
    margin: 0;
  }
</style>
