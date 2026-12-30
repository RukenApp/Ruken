<!-- A red count (components.md section 4). Its number is read aloud by the control it sits on, not by itself. -->
<script lang="ts">
  let { count }: { count: number } = $props();
</script>

<span class="count" aria-hidden="true" data-state={count > 0 ? "some" : "none"}>{count > 99 ? "99+" : count}</span>

<style>
  .count {
    display: inline-grid;
    place-items: center;
    min-width: var(--icon-small);
    height: var(--icon-small);
    padding: 0 var(--space-1);
    border-radius: var(--radius-chip);
    background: var(--pip);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-xs) / 1 var(--font-text);
    animation: rk-pop var(--move-spring) var(--move-spring-ease);
  }
  [data-state="none"] {
    display: none;
  }
</style>
