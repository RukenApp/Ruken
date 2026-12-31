<!-- Xbox Game Pass's one card with one action: this game can't start in this browser, or can't be controlled here yet. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickBrowserWords } from "../../lib/words/browser/index.ts";

  let {
    what,
    name,
    keys = false,
    onplay,
    onback,
  }: {
    what: "browser" | "pad";
    name: string;
    /** It also plays with a keyboard and a mouse. */ keys?: boolean;
    onplay?: () => void;
    onback: () => void;
  } = $props();
  const words = getWords(),
    w = pickBrowserWords(words.locale);
</script>

<!-- The browser says nothing of a gamepad before a button on it is pressed. -->
<svelte:window ongamepadconnected={onplay} />
{#if what === "browser"}
  <Card open title={w.needs(name)} onclose={onback}>
    <p>{w.how}</p>
    <Button wide data-pad-first="" onclick={onback}>{words.gameLoading.back}</Button>
  </Card>
{:else}
  <Card open title={w.pad(name)} onclose={onback}>
    <p>{w.connect}</p>
    {#if keys}<p>{w.computer}</p>{/if}
    <Button wide onclick={onback}>{words.gameLoading.back}</Button>
    <Button wide variant="link" onclick={onplay}>{w.anyway}</Button>
  </Card>
{/if}

<style>
  p {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-md);
  }
</style>
