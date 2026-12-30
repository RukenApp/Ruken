<!-- Xbox Game Pass news. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import type { GamePage } from "./page.ts";
  let { game, preview = false }: { game: GamePage; preview?: boolean } = $props();
  const words = getWords(),
    w = words.gamePage;
  const format = makeFormat({ language: words.locale, timeZone: "America/Chicago" });
</script>

{#each game.updates.slice(0, preview ? 1 : undefined) as post, i (i)}
  <article class:preview>
    <small>{format.date(post.date)}</small>
    <strong lang={post.in} dir={post.in ? "auto" : undefined}>{post.title}</strong>
    <p lang={post.in} dir={post.in ? "auto" : undefined}>{post.body}</p>
    {#if post.picture}<img src={post.picture} alt={post.title} loading="lazy" />{/if}
  </article>
{:else}
  <strong>{w.empty}</strong><span>{w.later(game.maker)}</span>
{/each}

<style>
  article {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  small {
    color: var(--pg-soft);
  }
  p {
    margin: 0;
    white-space: pre-wrap;
  }
  .preview p {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
  }
  img {
    width: 100%;
    border-radius: var(--radius-field);
  }
  .preview img {
    aspect-ratio: 16/7;
    object-fit: cover;
  }
</style>
