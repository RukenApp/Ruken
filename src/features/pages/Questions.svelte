<!-- Questions on a public page (public.html), each folded over its answer, with the first one open. Reference: Linktree. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";

  let { questions }: { questions: readonly { ask: string; answer: string }[] } = $props();
</script>

<div data-state="ready">
  {#each questions as { ask, answer }, at (ask)}
    <details open={at === 0}>
      <summary>{ask}<Icon name="down" size="small" /></summary>
      <p>{answer}</p>
    </details>
  {/each}
</div>

<style>
  div {
    width: 100%;
  }
  details {
    border-top: var(--thin-line) solid var(--site-line);
  }
  details:first-child {
    border-top: 0;
  }
  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 4rem;
    padding: 0.625rem 0;
    border-radius: var(--radius-chip);
    font: var(--weight-strong) 1.1875rem / 1.3 var(--font-text);
    overflow-wrap: anywhere;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary > :global(.icon) {
    color: var(--pay-light);
  }
  [open] > summary > :global(.icon) {
    rotate: 180deg;
  }
  p {
    max-width: 44em;
    margin: 0;
    padding: 0 3rem 1.375rem 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    p {
      padding-right: 0;
    }
  }
</style>
