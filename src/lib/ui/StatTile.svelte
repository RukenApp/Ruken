<!-- A number on a page (components.md section 6): a small label, a big number, a line under it. Game page, Studio
     numbers and money, staff Money and Numbers. One that opens something is a link, with an arrow. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Stars from "./Stars.svelte";

  let {
    label,
    value,
    line,
    stars,
    href,
  }: { label: string; value: string; line?: string; stars?: number; /** Where it goes. */ href?: string } = $props();
</script>

{#snippet inside()}
  <small>
    {label}{#if href}<Icon name="next" size="small" />{/if}
  </small>
  <b>
    {value}{#if stars !== undefined}<span class="stars"><Stars value={stars} /></span>{/if}
  </b>
  {#if line}<span>{line}</span>{/if}
{/snippet}

{#if href}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
  <a class="stat" {href} data-state="rest">{@render inside()}</a>
{:else}
  <div class="stat" data-state="rest">{@render inside()}</div>
{/if}

<style>
  .stat {
    display: grid;
    gap: var(--space-1);
    align-content: start;
    min-width: 0;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt);
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  small {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    color: var(--sage);
    font: var(--weight-text) var(--text-xs) / 1.2 var(--font-text);
  }
  b {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--space-2);
    font: var(--weight-text) var(--title-md) / 1 var(--pg-font);
  }
  span {
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text);
    text-wrap: balance;
  }
  .stars {
    display: inline-flex;
  }
  /* "2 568,55 $US" stays on one line. */
  b:where(:not(:lang(en))) {
    font-size: var(--text-xl);
  }
  @media (max-width: 30rem) {
    b {
      font-size: var(--title-sm);
    }
    .stars {
      display: none;
    }
  }
</style>
