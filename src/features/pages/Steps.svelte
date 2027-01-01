<!-- What happens, in order, on a public page (public.html): each step has its number, its name and one line. Reference: Linktree. -->
<script lang="ts">
  let { steps }: { steps: readonly { title: string; detail: string }[] } = $props();
</script>

<ol data-state="ready">
  {#each steps as { title, detail } (title)}<li><b>{title}</b><span>{detail}</span></li>{/each}
</ol>

<style>
  ol {
    display: grid;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: step;
  }
  li {
    display: grid;
    grid-template-columns: 3rem minmax(0, 1fr);
    gap: var(--space-1) 1.125rem;
    padding: 1.125rem 0;
    border-top: var(--thin-line) solid var(--site-line);
    counter-increment: step;
    overflow-wrap: break-word;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  li:first-child {
    padding-top: 0;
    border-top: 0;
  }
  li::before {
    content: counter(step);
    grid-row: span 2;
    color: var(--pay-light);
    font: var(--weight-text) 2rem / 1 var(--font-display);
  }
  b {
    font: var(--weight-strong) 1.1875rem / 1.3 var(--font-text);
  }
  span {
    grid-column: 2;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    li {
      grid-template-columns: 2.125rem minmax(0, 1fr);
      column-gap: 0.625rem;
    }
  }
</style>
