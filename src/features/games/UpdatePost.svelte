<!-- One update of a game, in the reader's language or as it was written. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import type { GamePage } from "./page.ts";
  import TranslatedNote from "./TranslatedNote.svelte";
  let { post, preview = false }: { post: GamePage["updates"][number]; preview?: boolean } = $props();
  const id = $props.id();
  const format = makeFormat({ language: getWords().locale, timeZone: "America/Chicago" });
  let original = $state(false);
  const shown = $derived(original && post.was ? { ...post.was, in: "en" } : post);
</script>

<article class:preview>
  <small>{format.date(post.date)}</small>
  <strong {id} lang={shown.in} dir={shown.in ? "auto" : undefined}>{shown.title}</strong>
  <p lang={shown.in} dir={shown.in ? "auto" : undefined}>{shown.body}</p>
  {#if post.was}<TranslatedNote bind:original of={id} />{/if}
  {#if post.picture}<img src={post.picture} alt={shown.title} loading="lazy" />{/if}
</article>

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
