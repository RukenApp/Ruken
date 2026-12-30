<!-- Linktree, studio.html#money: the asks for shares that name the reader. Money puts the ones that wait for an answer first, and the others last. -->
<script lang="ts">
  import Row from "../../../lib/ui/Row.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { SharesOnMoney } from "../../money/money.browser.ts";
  import "../studio.css";

  let { asks }: { asks: SharesOnMoney["asks"] } = $props();
  const w = pickMoneyWords(getWords().locale),
    { shares } = w;
</script>

{#if asks.length}
  <div class="panel" data-asks>
    {#each asks as { id, asker, handle, answer } (id)}
      {@const says = answer === "yes" ? shares.saidYes : answer === "no" ? shares.saidNo : shares.wantsLine}
      <Row
        title={shares.wants(asker ?? w.statement.left)}
        line={handle ? "@" + handle + " · " + says : says}
        value={answer ? undefined : shares.look}
        href={"/studio/money/shares/" + id}
      />
    {/each}
  </div>
{/if}
