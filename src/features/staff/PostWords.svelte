<!-- What someone wrote, as staff read it before a call: in practice, and on the card that looks a call over. Reference: Xbox
     Game Pass tiles. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { CallWords } from "./rooms/first-week.browser.ts";

  let { post }: { post: CallWords } = $props();
  const words = pickStaffWords(getWords().locale),
    kinds = { ...words.kind, ...words.lookOver.kind };
</script>

<Tile title={[kinds[post.kind], post.game].filter(Boolean).join(" · ")}>
  {#if post.stars}<b>{words.stars(post.stars)}</b>{/if}
  {#if post.title}<b>{post.title}</b>{/if}
  {#if post.words}<p class="words">{post.words}</p>{/if}
  {#if post.note}<p class="words">{words.lookOver.note(post.note)}</p>{/if}
</Tile>

<style>
  b {
    font-weight: var(--weight-strong);
  }
  /* A card makes its paragraphs faint, and this is what the call is about. */
  .words.words {
    color: var(--chalk);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
