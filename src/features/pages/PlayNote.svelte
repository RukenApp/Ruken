<!-- What a person at Ruken wrote after playing a game, as a pale note (public.html). Reference: Linktree. -->
<script lang="ts">
  let {
    title,
    text,
    example,
    line,
  }: {
    title?: string;
    text: string;
    /** Words that are not part of every note, underlined after it. `line` says what they are. */
    example?: string;
    /** A small line under the note. */
    line?: string;
  } = $props();
</script>

<div data-state="ready">
  {#if title}<b>{title}</b>{/if}
  <p>
    {text}
    {#if example}<u>{example}</u>{/if}
  </p>
  {#if line}<small>{line}</small>{/if}
</div>

<style>
  div {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    align-content: start;
    width: 100%;
    padding: var(--space-5) 1.5rem;
    border-radius: var(--radius-button);
    background: var(--pay-light);
    color: var(--felt);
    overflow-wrap: break-word;
  }
  b {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  p {
    margin: 0;
    font: var(--weight-text) 1.3125rem / 1.38 var(--font-display);
    text-wrap: pretty;
  }
  u {
    text-decoration: underline dotted var(--line);
    text-underline-offset: var(--space-1);
  }
  small {
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    div {
      padding: 1.125rem 1.25rem;
      border-radius: var(--radius-tile);
    }
    p {
      font-size: 1.1875rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    p {
      font-size: 1.125rem;
    }
  }
</style>
