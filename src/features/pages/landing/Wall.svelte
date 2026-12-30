<!-- Xbox Game Pass game tiles, with static posters on first load. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { Poster } from "./wall.ts";
  let { posters }: { posters: Poster[] } = $props();
</script>

<div class="wall" data-state={posters.length ? "ready" : "empty"}>
  {#each posters as game (game.slug)}
    <a href={resolve("/g/[slug]", { slug: game.slug })}>
      <img src={game.src} alt={game.name} width="360" height="640" />
    </a>
  {/each}
</div>

<style>
  .wall {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);
  }
  a {
    border-radius: var(--radius-field);
    overflow: hidden;
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    aspect-ratio: 9/16;
    object-fit: cover;
  }
  img {
    transition: scale var(--move-card) var(--move-ease);
  }
  a:hover img {
    scale: var(--hover-picture);
  }
</style>
