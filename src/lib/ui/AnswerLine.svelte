<!-- A label and its value with Change at the right (components.md section 6), for "check it, then send" pages and
     statements. Studio, staff. -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();

  let { label, value, onchange }: { label: string; value: string; onchange?: () => void } = $props();
</script>

<div class="answer" data-state={onchange ? "changeable" : "rest"}>
  <span class="words"><small>{label}</small><b>{value}</b></span>
  {#if onchange}<button type="button" onclick={onchange}>{words.answerLine.change}</button>{/if}
</div>

<style>
  .answer {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-big);
    padding: var(--space-2) 0;
    border-top: var(--thin-line) solid var(--wash);
  }
  .words {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }
  small {
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1.2 var(--font-text);
  }
  b {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    overflow-wrap: anywhere;
  }
  button {
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    cursor: pointer;
  }
</style>
