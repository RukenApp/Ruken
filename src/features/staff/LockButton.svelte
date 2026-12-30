<!-- Locks something that could harm a child (staff.html #holdp). Red words in a red line, so it is never taken for one of the calls
     beside it. The press only opens a card that asks. Reference: Xbox Game Pass. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  let {
    state = "rest",
    onclick,
  }: { state?: ComponentProps<typeof Button>["state"]; onclick: (event: MouseEvent) => void } = $props();
  const { held: w, shell } = pickStaffWords(getWords().locale);
</script>

<div><Button wide variant="remove" {state} busyWord={shell.saving} {onclick}>{w.lock}</Button></div>

<style>
  div {
    display: grid;
    min-width: 0;
  }
  div :global(.remove) {
    box-shadow: inset 0 0 0 var(--line) var(--coral-light);
    color: var(--coral-light);
    line-height: var(--line-tight);
  }
</style>
