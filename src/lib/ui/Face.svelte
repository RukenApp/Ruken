<!-- A person's or studio's picture, always a squircle (owner rule in the feed pass; components.md section 6). With no
     picture yet it is a soft colour, never a letter. -->
<script lang="ts">
  let { src, name, size = "normal" }: { src?: string; name: string; size?: "small" | "normal" | "big" } = $props();
</script>

{#if src}
  <img class="face {size}" {src} alt={name} data-state="picture" />
{:else}
  <span class="face {size} none" role="img" aria-label={name} data-state="none"></span>
{/if}

<style>
  .face {
    display: inline-block;
    flex: none;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    object-fit: cover;
  }
  .small {
    width: var(--face-small);
    height: var(--face-small);
  }
  .big {
    width: calc(var(--face) * 2.5);
    height: calc(var(--face) * 2.5);
    border-radius: var(--radius-tile);
  }
  .none {
    background: linear-gradient(135deg, var(--lilac), var(--coral));
  }
</style>
