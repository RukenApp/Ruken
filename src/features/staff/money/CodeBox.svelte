<!-- The six numbers from the code app, on every press that lets money leave or gives someone on staff more. It is the staff sign-in's own six boxes
     (staff.html #login), with why the last ones didn't count under them. Reference: Xbox Game Pass's code entry. -->
<script lang="ts">
  import CodeBoxes from "../../../lib/ui/CodeBoxes.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import type { CodeProblem } from "../rooms/asks.browser.ts";

  let {
    value = $bindable(""),
    problem,
    busy = false,
    line,
  }: {
    value?: string;
    /** Why the numbers before these didn't count. Whoever sets it empties `value`. */ problem?: CodeProblem;
    busy?: boolean;
    /** Why it asks, for a press that isn't about money. */ line?: string;
  } = $props();
  const w = pickMoneyDeskWords(getWords().locale).code;
  let box: HTMLElement;
  // It is about the numbers that were sent, so it goes as soon as new ones are typed.
  const why = $derived(value || busy ? undefined : problem);
  $effect(() => {
    if (problem && !busy) giveFocus(box.querySelector("input"));
  });
</script>

<div bind:this={box} class="box" data-state={busy ? "busy" : (why ?? "rest")}>
  <CodeBoxes
    fieldsOnly
    label={w.label}
    wrong={why && w[why]}
    now={busy ? "checking" : why ? "wrong" : "waiting"}
    bind:value
  />
  <p>{line ?? w.line}</p>
</div>

<style>
  .box {
    display: grid;
    gap: var(--space-3);
  }
  p {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
