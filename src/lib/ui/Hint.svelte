<!-- The line under a field that only explains (components.md section 5): sage. The page passes the words. -->
<script lang="ts">
  let { id, text }: { id?: string; text: string } = $props();
</script>

<p class="line" {id} data-state="rest">{text}</p>

<style>
  .line {
    margin: 0;
    font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text);
    color: var(--sage);
  }
</style>
