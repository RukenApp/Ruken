<!-- Asks before a clip or a picture of a game is locked. It stands beside the page and never in it. Reference: Xbox Game Pass confirm card. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import ReasonCard from "./ReasonCard.svelte";
  import type { MayLock } from "./rooms/child-safety.browser.ts";
  import type { LockAsk } from "./views.ts";

  let { ask = $bindable(), lock }: { ask?: LockAsk; lock: MayLock } = $props();
  const { held: w } = pickStaffWords(getWords().locale);
  function close(then: () => void) {
    ask = undefined;
    then();
  }
</script>

{#if ask}
  {@const { about, go, back } = ask}
  <ReasonCard
    title={w.locking}
    lines={[about, w.lockLine, lock === "owner" ? w.lockNextOwner : w.lockNext]}
    go={w.lockYes}
    onpick={() => close(go)}
    onclose={() => close(back)}
  />
{/if}
