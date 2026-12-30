<!-- The dark layer behind an open card (components.md section 2). It dims the page, never the card. A Card draws its own
     (the dialog's backdrop); this one is for what opens without a Card, such as the staff RoomList sliding in. -->
<script lang="ts">
  let { onclick }: { onclick?: (event: MouseEvent) => void } = $props();
</script>

<!-- A press on the dim closes what it sits behind; keys and the gamepad close it with Back, so it takes no focus. -->
<div class="dim" data-state="on" aria-hidden="true" {onclick}></div>

<style>
  .dim {
    position: fixed;
    inset: 0;
    z-index: var(--layer-dim);
    background: var(--dim);
    animation: rk-appear var(--move-card);
  }
</style>
