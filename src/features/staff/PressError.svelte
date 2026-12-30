<!-- What went wrong with a press on a post. It stands over the red button about harm to a child, so it has a box and a mark of its own
     and isn't read as part of that. Reference: Xbox Game Pass. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";

  let { text }: { text: string } = $props();
</script>

<p role="alert" data-state="wrong"><Icon name="info" /><span>{text}</span></p>

<style>
  p {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
    margin: 0;
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt-deep);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
  }
  p :global(.icon) {
    color: var(--wrong);
  }
</style>
