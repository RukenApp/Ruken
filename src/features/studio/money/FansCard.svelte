<!-- Linktree, studio.html#money: "Bring a fan". Money places it under the maker's own studio, only where makers have links. -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { Fans } from "../../money/money.browser.ts";
  import { moneyFormat } from "./written.ts";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    visit = (path: string) => location.assign(path),
    fans,
    small = false,
  }: {
    visit?: (path: string) => void;
    fans: Fans;
    /** It stands under a heading of its studio's. */ small?: boolean;
  } = $props();
  const { locale } = getWords(),
    { fans: w } = pickMoneyWords(locale),
    f = moneyFormat(locale);
  const newest = $derived(fans.months[0]);
</script>

<div class="panel group" data-fans={fans.count ? "some" : "none"} data-state="ready">
  <svelte:element this={small ? "h3" : "h2"}>{w.title}</svelte:element>
  <p>{together(w.row, w.line(fans.studio))}</p>
  {#if fans.count}
    <p>
      <span class="hint">{w.brought}</span><br /><strong>
        {fans.count.toLocaleString(locale)}{#if newest}{" · " +
            w.inMonth(f.price(newest.cents), f.monthYear(newest.month))}{/if}
      </strong>
    </p>
  {/if}
  <div>
    <Button variant="quiet" onclick={() => visit("/studio/money/fans")}><Icon name="link" size="small" />{w.go}</Button>
  </div>
</div>

<style>
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  .panel :global(.button.quiet) {
    background: var(--felt);
  }
</style>
