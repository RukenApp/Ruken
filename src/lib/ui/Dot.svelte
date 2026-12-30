<!-- A small dot for "new" or "live" (components.md section 4); the menu's inbox dot is the small white one. -->
<script lang="ts">
  let { kind = "new" }: { kind?: "new" | "live" | "inbox" } = $props();
</script>

<span class="dot {kind}" aria-hidden="true" data-state={kind}></span>

<style>
  .dot {
    display: inline-block;
    width: var(--space-3);
    height: var(--space-3);
    border-radius: var(--radius-round);
    background: var(--pip);
    flex: none;
  }
  .inbox {
    width: var(--dot-small);
    height: var(--dot-small);
    background: var(--chalk);
    box-shadow: 0 0 0 var(--line) var(--felt-raised);
    corner-shape: var(--corner-round);
  }
  .live {
    box-shadow: 0 0 0 var(--space-1) var(--wash);
  }
</style>
