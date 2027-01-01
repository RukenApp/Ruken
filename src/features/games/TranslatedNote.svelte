<!-- What stands under words that our AI translated, and the press that shows the original. Reference: the note under a translated post on X. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import type { GamePage, TranslatedPart } from "./page.ts";
  import { showsOriginal, swap } from "./originals.svelte.ts";
  let {
    game,
    part,
    of,
  }: {
    game: GamePage;
    part: TranslatedPart;
    /** The id of the heading of what it is under, for a screen reader on a page with many. */
    of?: string;
  } = $props();
  const w = pickGamePageWords(getWords().locale).translated;
  const original = $derived(showsOriginal(game, part));
  const translated = $derived(
    part === "about"
      ? game.aboutWas
      : part === "achievements"
        ? game.achievements.some(row => row.was)
        : game.updates[part]?.was,
  );
</script>

{#if translated}
  <div class="translated" data-state={original ? "original" : "translated"}>
    <small>{w.from}</small>
    <Button variant="plain" aria-describedby={of} onclick={() => swap(game, part)}>
      {original ? w.again : w.original}
    </Button>
  </div>
{/if}

<style>
  .translated {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-2);
  }
  /* Quieter than the words above it, and as big to press as any other. */
  .translated :global(.button) {
    padding-inline: var(--space-2);
    font-size: var(--text-sm);
    text-decoration: underline;
    text-underline-offset: var(--space-1);
  }
  small {
    color: var(--pg-soft);
  }
</style>
