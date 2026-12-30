<!-- The line under a field when it is wrong (components.md section 5): coral, and it says why and what to do. The page
     passes the words. Read aloud as soon as it shows. -->
<script lang="ts">
  let { id, text }: { id?: string; text: string } = $props();
</script>

<p class="line" {id} role="alert" data-state="wrong">{text}</p>

<style>
  .line {
    margin: 0;
    font: var(--weight-strong) var(--text-sm) / var(--line-tight) var(--font-text);
    color: var(--wrong);
    animation: rk-arrive var(--move-toast) var(--move-ease);
  }
</style>
