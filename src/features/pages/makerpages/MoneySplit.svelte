<!-- An example of where money goes (public.html #paid), drawn to scale: one bar cut into its parts, or with `apart` a bar
     for each. Reference: Linktree. -->
<script lang="ts">
  import { getWords } from "../../../lib/ui/words.ts";

  let {
    title,
    parts,
    apart = false,
  }: {
    title: string;
    parts: readonly { label: string; cents: number }[];
    apart?: boolean;
  } = $props();
  const dollars = new Intl.NumberFormat(getWords().locale, { style: "currency", currency: "USD" });
  const whole = $derived(parts.reduce((sum, { cents }) => sum + cents, 0));
</script>

<div class="split" data-state="ready">
  <h3>{title}</h3>
  {#if !apart}<div class="bar" aria-hidden="true">
      {#each parts as { label, cents } (label)}<i style:flex-grow={cents}></i>{/each}
    </div>{/if}
  <ul class:apart>
    {#each parts as { label, cents } (label)}
      <li>
        {#if !apart}<i aria-hidden="true"></i>{/if}
        <span>{label}</span><b>{dollars.format(cents / 100)}</b>
        {#if apart}<i aria-hidden="true" style:width="{(cents * 100) / whole}%"></i>{/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .split {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.875rem;
    width: 100%;
  }
  h3 {
    margin: 0;
    font: var(--weight-strong) 1.1875rem / 1.25 var(--font-text);
    text-wrap: pretty;
    overflow-wrap: break-word;
  }
  i {
    background: var(--sage);
  }
  .bar i:first-child,
  li:first-child i,
  .apart i {
    background: var(--pay-light);
  }
  .bar {
    display: flex;
    gap: 0.1875rem;
    height: 4rem;
    border-radius: var(--radius-button);
    overflow: hidden;
  }
  .bar i {
    flex-basis: 0;
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 1.125rem minmax(0, 1fr) auto;
    gap: var(--space-3);
    align-items: center;
    padding: 0.625rem 0;
    border-top: var(--thin-line) solid var(--site-line);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  li:first-child {
    border-top: 0;
  }
  span {
    min-width: 0;
    overflow-wrap: break-word;
  }
  b {
    font: var(--weight-strong) 1.125rem / var(--line-text) var(--font-text);
  }
  li > i {
    width: 1.125rem;
    height: 1.125rem;
    border-radius: var(--space-1);
  }
  .apart {
    gap: var(--space-4);
  }
  .apart li {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-1) var(--space-3);
    padding: 0;
    border-top: 0;
  }
  .apart i {
    grid-column: 1 / -1;
    height: 0.875rem;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .bar {
      height: 3.25rem;
      border-radius: var(--radius-field);
    }
  }
</style>
