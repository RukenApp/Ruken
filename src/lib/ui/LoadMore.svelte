<!-- The foot of a long list (components.md section 6): Show more, Loading, Try again, then the end. It follows the
     Loader machine (section 9): ready shows Show more, loadingMore shows Loading, moreFailed shows Try again. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import type { LoaderState } from "../machines/loader.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    now = "ready",
    more = words.list.more,
    failed = words.list.didntLoad,
    onmore,
    onretry,
  }: {
    now?: LoaderState;
    more?: string;
    failed?: string;
    onmore?: () => void;
    onretry?: () => void;
  } = $props();
</script>

<div class="more" data-state={now}>
  {#if now === "end"}
    <p>{words.list.end}</p>
  {:else if now === "moreFailed"}
    <p class="bad">{failed}</p>
    <Button variant="quiet" wide onclick={onretry}>{words.common.tryAgain}</Button>
  {:else if now === "ready" || now === "loadingMore"}
    <Button
      variant="quiet"
      wide
      state={now === "loadingMore" ? "busy" : "rest"}
      busyWord={words.list.loading}
      onclick={onmore}
    >
      {more}
    </Button>
  {/if}
</div>

<style>
  .more {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    padding: var(--space-3) 0;
  }
  p {
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1.3 var(--font-text);
  }
  .bad {
    color: var(--wrong);
  }
</style>
