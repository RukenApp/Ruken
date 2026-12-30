<!-- A wide picture or silent video across the top of a profile or a dressed game page (components.md section 7). Its
     video never has sound and stops for reduced motion; the profile song chip sits on it as `children`. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { video, picture, label, children }: { video?: string; picture?: Snippet; label: string; children?: Snippet } =
    $props();
  let still = $state(false);

  $effect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    still = query.matches;
  });
</script>

<div class="banner" role="img" aria-label={label} data-state={video && !still ? "video" : "picture"}>
  {#if picture}<span class="pic">{@render picture()}</span>{/if}
  {#if video && !still}<video src={video} autoplay muted loop playsinline aria-hidden="true"></video>{/if}
  {#if children}<span class="on">{@render children()}</span>{/if}
</div>

<style>
  .banner {
    position: relative;
    width: 100%;
    height: calc(var(--target-big) * 3.3);
    overflow: hidden;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .pic,
  video {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .pic :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .on {
    position: absolute;
    top: var(--space-3);
    left: var(--space-3);
  }
  @media (max-width: 30rem) {
    .banner {
      height: calc(var(--target-big) * 2);
      border-radius: var(--radius-field);
    }
  }
</style>
