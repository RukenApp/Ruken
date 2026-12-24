<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import type { LastPay } from "./last-pay.ts";

  let { lastPay, day, asked = false, onfirst, onready }: {
    lastPay: LastPay; day: string; asked?: boolean; onfirst?: (path: string) => void; onready?: (ready: boolean) => void;
  } = $props();
  const words = getWords();
  const load = () => import("./LastPayLines.svelte").then(m => m.default);
  let tries = $state(0);
  let box = $state<HTMLDivElement>();
  let lines = $state<object>();
  $effect(() => { onready?.(!box && !!lines); });

  function retry() {
    tries++;
    void giveLostFocus(() => box?.closest("dialog") ?? document.querySelector<HTMLDialogElement>("dialog[open]"));
  }
</script>

{#key tries}
  {#await load()}
    <Spinner />
  {:then LastPayLines}
    <LastPayLines bind:this={lines} {lastPay} {day} {asked} {onfirst} />
  {:catch}
    <div bind:this={box}>
      <p role="alert">{words.buy.loadFailedLine}</p>
      <Button wide variant="quiet" onclick={retry}>{words.common.tryAgain}</Button>
    </div>
  {/await}
{/key}
