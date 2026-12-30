<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { words } from "./controls.svelte.ts";
  const w = words();
</script>

<p><Icon name="lock" size="small" />{w.private}</p>

<style>
  p {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    color: var(--sage);
    margin: 0;
    font-size: var(--text-sm);
  }
</style>
