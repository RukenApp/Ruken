<!-- Locks something that could harm a child (staff.html #holdp). Red words in a red line, so it is never taken for one of the calls
     beside it. The press only opens a card that asks. Where that lock is shut, it says what to do, with the address to copy, never the
     words. Reference: Xbox Game Pass. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { locksHere, tellLine, type Beside } from "./locks.ts";

  let { state = "rest", picture = false, beside = "up", address, onclick }: {
    state?: ComponentProps<typeof Button>["state"]; /** For somebody's own photo or banner. That lock is never shut. */ picture?: boolean;
    beside?: Beside; /** Where it is, for the Owner to be told. */ address?: string | null; onclick: (event: MouseEvent) => void;
  } = $props();
  const { held: w, shell } = pickStaffWords(getWords().locale), locks = locksHere();
</script>

{#if picture || locks.open}<div><Button wide variant="remove" {state} busyWord={shell.saving} {onclick}>{w.lock}</Button></div>
{:else}
  <p>{tellLine(w, locks, beside)}</p>
  {#if address && beside !== "hidden" && !locks.owner}<code>{address}</code>{/if}
{/if}

<style>
  p { margin: 0; color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
  code { overflow-wrap: anywhere; user-select: all; }
  div { display: grid; min-width: 0; }
  div :global(.remove) { box-shadow: inset 0 0 0 var(--line) var(--coral-light); color: var(--coral-light); line-height: var(--line-tight); }
</style>
