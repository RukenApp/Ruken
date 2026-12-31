<!-- One word on a thing's state: Live, Waiting for a check, Sent back, Not finished, Retired, Held, New
     (components.md section 4). The word comes from the page, which knows the thing. -->
<script lang="ts">
  let {
    kind,
    word,
  }: { kind: "live" | "waiting" | "sentBack" | "notFinished" | "retired" | "held" | "new"; word: string } = $props();
</script>

<span class="pill {kind}" data-state={kind}>{word}</span>

<style>
  .pill {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-chip);
    background: var(--felt);
    color: var(--sage);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    white-space: nowrap;
  }
  /* Two lines rather than past its row's edge. */
  .pill:not(:lang(en)) {
    white-space: normal;
  }
  /* A row can have the page's colour, where the pill would not show. */
  :global(:where(.rk-row)) .pill {
    background: var(--felt-deep);
  }
  .live {
    background: var(--done);
    color: var(--chalk);
  }
  .waiting {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  .sentBack,
  .held {
    background: var(--felt-deep);
    color: var(--coral);
  }
  .new {
    background: var(--pip);
    color: var(--chalk);
  }
</style>
