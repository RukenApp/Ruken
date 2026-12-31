<!-- Xbox Game Pass news. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import type { GamePage } from "./page.ts";
  import UpdatePost from "./UpdatePost.svelte";
  let { game, preview = false }: { game: GamePage; preview?: boolean } = $props();
  const w = getWords().gamePage;
</script>

{#each game.updates.slice(0, preview ? 1 : undefined) as post, i (game.slug + i)}
  <UpdatePost {post} {preview} />
{:else}
  <strong>{w.empty}</strong><span>{w.later(game.maker)}</span>
{/each}
