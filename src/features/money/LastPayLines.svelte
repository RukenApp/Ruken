<!-- What "Delete my account" says about someone's last pay, in place of the card's own first line. Reference: the card it is on (SettingsScreen). -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickMoneyWords } from "../../lib/words/money/index.ts";
  import { lastPayLines, type LastPay } from "./last-pay.ts";

  let { lastPay, day, onadd }: { lastPay: LastPay; /** When the 14 days end, as the card writes it. */ day: string; onadd?: () => void } = $props();
  const words = getWords(), w = pickMoneyWords(words.locale).leaving, format = makeFormat({ language: words.locale });
  const goes = $derived(`${words.settings.goes(day)} ${words.settings.lost}`);
</script>

{#each lastPayLines(lastPay, day, goes, cents => format.price(cents, "USD"), w) as line (line)}<p>{line}</p>{/each}
{#if lastPay.way === "none" && onadd}<Button wide variant="quiet" onclick={onadd}>{w.add}</Button>{/if}

<style>
  p { margin: 0; }
</style>
