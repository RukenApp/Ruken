<!-- Linktree, studio.html#money: "Bring a fan". Money places it (Unit F1), only where makers have links. -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { Fans } from "../../money/money.browser.ts";
  import { fanFormat } from "./fans.ts";
  import "../studio.css";

  let { visit = (path: string) => location.assign(path), fans }: { visit?: (path: string) => void; fans: Fans } = $props();
  const { locale } = getWords(), { fans: w } = pickMoneyWords(locale), { dollars, month } = fanFormat(locale);
  const newest = $derived(fans.months[0]);
</script>

<div class="panel group" data-fans={fans.count ? "some" : "none"} data-state="ready">
  <h2>{w.title}</h2>
  <p>{w.row} {w.line(fans.studio)}</p>
  {#if fans.count}
    <p><span class="hint">{w.brought}</span><br /><strong>{fans.count.toLocaleString(locale)}{#if newest}{" · " + w.inMonth(dollars(newest.cents), month(newest.month))}{/if}</strong></p>
  {/if}
  <div><Button variant="quiet" onclick={() => visit("/studio/money/fans")}><Icon name="link" size="small" />{w.go}</Button></div>
</div>

<style>
  .panel :global(.button.quiet) { background: var(--felt); }
</style>
