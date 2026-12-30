<!-- The box under a ChatThread (components.md section 6): what you write, and Send. The Command machine (section 9)
     moves it: sending shows Sending, failed says Try again and keeps your words, done empties the box. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import TextArea from "./TextArea.svelte";
  import type { CommandState } from "../machines/command.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    label = words.chat.write,
    send = words.chat.send,
    value = $bindable(""),
    now = "idle",
    onsend,
  }: { label?: string; send?: string; value?: string; now?: CommandState; onsend?: (text: string) => void } = $props();
  const empty = $derived(value.trim() === "");
</script>

<form
  class="box"
  data-state={now === "idle" && empty ? "empty" : now}
  onsubmit={event => {
    event.preventDefault();
    if (!empty) onsend?.(value.trim());
  }}
>
  <TextArea {label} bind:value rows={3} />
  {#if now === "failed"}<p class="bad" role="alert">{words.share.didntSend}</p>{/if}
  <Button wide state={now === "sending" ? "busy" : empty ? "disabled" : "rest"} type="submit">
    {now === "failed" ? words.common.tryAgain : send}
  </Button>
</form>

<style>
  .box {
    display: grid;
    gap: var(--space-3);
  }
  .bad {
    margin: 0;
    color: var(--wrong);
    font: var(--weight-strong) var(--text-sm) / 1.4 var(--font-text);
  }
</style>
