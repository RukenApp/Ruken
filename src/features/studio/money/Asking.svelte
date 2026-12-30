<!-- The card to ask about one thing, which loads when someone presses Ask, and the line that says it was sent. -->
<script lang="ts">
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import type { About } from "./ask.ts";

  let {
    about = $bindable(),
    onasked,
    heading,
  }: {
    /** What is asked about, while the card is open. */ about?: About;
    /** Reads the page again, with the question that was just sent. */ onasked: () => Promise<void>;
    /** What gets the focus when the button that was pressed is gone. */ heading: () => HTMLElement | undefined;
  } = $props();
  const { ask } = pickMoneyWords(getWords().locale);
  let sent = $state(0);
  async function reload() {
    await onasked();
    about = undefined;
    sent += 1;
    void giveLostFocus(heading);
  }
</script>

{#if about}
  {#await import("./LineAsk.svelte") then { default: LineAsk }}
    <LineAsk {about} onsent={reload} onclose={() => (about = undefined)} />
  {:catch}<Toast message={ask.failed} kind="note" ongone={() => (about = undefined)} />{/await}
{/if}
{#if sent}{#key sent}<Toast message={ask.sent} />{/key}{/if}
