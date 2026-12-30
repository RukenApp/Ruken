<!-- The gamepad and keyboard ring (components.md section 8): the chosen thing wears a thick white ring with a pale blue
     glow, one on screen at a time (tokens.css, :focus-visible). Inside a solid panel the ring is a plain white line that
     hugs the chosen thing, with no glow (owner 2026-12-05 20:29 UTC): wrap the panel's content in this. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { solid = true, children }: { solid?: boolean; children: Snippet } = $props();
</script>

<div class="ring" class:rk-solid={solid} data-state={solid ? "solid" : "glow"}>{@render children()}</div>

<style>
  .ring {
    display: contents;
  }
</style>
