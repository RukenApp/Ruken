<!-- Xbox Game Pass checkout, with a simulated wallet in previews. -->
<script module lang="ts">
  export type CryptoState = "crypto" | "cloading" | "cloadfail" | "cwait" | "scan" | "cfail";
</script>

<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import QRBox from "../../lib/ui/QRBox.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import { pickPayingWords } from "../../lib/words/paying/index.ts";

  let {
    state,
    code,
    choose,
    respond,
    retry,
    close,
    back,
  }: {
    state: CryptoState;
    code: string;
    choose: (scan: boolean) => void;
    respond: (yes: boolean) => void;
    retry: () => void;
    close: () => void;
    back: () => void;
  } = $props();
  const { common, locale } = getWords(),
    { cardForm } = pickPayingWords(locale),
    w = pickJoiningWords(locale);
  const waiting = $derived(state === "cwait" || state === "scan");
</script>

<Card open look="solid" title={cardForm.crypto} onclose={close} onback={waiting ? back : undefined}>
  <div class="wallet rk-solid" data-state={state}>
    {#if state === "cloading"}
      <Spinner />
    {:else if state === "cloadfail"}
      <FieldError text={w.walletFail} />
      <p>{w.retry}</p>
    {:else if state === "scan"}
      <p>{w.scan}</p>
      <QRBox size="small" name={cardForm.crypto} link={code} />
    {:else if state === "cwait"}
      <p><Spinner /> {w.confirm}</p>
    {:else}
      {#if state === "cfail"}<FieldError text={w.cancelled} />{:else}<p>{w.wallet}</p>{/if}
      <Button wide variant="quiet" onclick={() => choose(false)}>{w.here}</Button>
      <Button wide variant="quiet" onclick={() => choose(true)}>{w.other}</Button>
    {/if}
  </div>
  {#snippet actions()}
    {#if state === "cloadfail"}
      <Button onclick={retry}>{common.tryAgain}</Button>
    {:else if waiting}
      <Button onclick={() => respond(true)}>{w.free}</Button>
      <Button variant="quiet" onclick={() => respond(false)}>{w.stop}</Button>
    {/if}
  {/snippet}
</Card>

<style>
  .wallet {
    display: grid;
    gap: var(--space-3);
    justify-items: center;
  }
  .wallet :global(button) {
    font-size: var(--text-md);
  }
</style>
