<!-- What someone wrote, as staff read it before a call: in practice, and on the card that looks a call over. Reference: Xbox
     Game Pass tiles. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { PracticePost } from "./rooms/first-week.browser.ts";

  let { post }: { post: PracticePost } = $props();
  const words = pickStaffWords(getWords().locale);
</script>

<Tile title={`${words.kind[post.kind]} · ${post.game}`}>
  {#if post.stars}<b>{words.stars(post.stars)}</b>{/if}
  {#if post.title}<b>{post.title}</b>{/if}
  {#if post.words}<p class="words">{post.words}</p>{/if}
</Tile>

<style>
  b { font-weight: var(--weight-strong); }
  /* A card makes its paragraphs faint, and this is what the call is about. */
  .words.words { color: var(--chalk); }
</style>
