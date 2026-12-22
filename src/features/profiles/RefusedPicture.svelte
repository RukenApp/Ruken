<!-- YouTube Studio's channel notice, profile.html .picno. A new picture we couldn't use, said to its owner. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import type { RefusalReason } from "./ports.ts";

  let { reason, keeps, languages, actions }: {
    reason: RefusalReason;
    /** An older picture is still up. */
    keeps: boolean;
    languages?: readonly string[]; actions?: Snippet;
  } = $props();
  const words = getWords();
  const w = $derived(pickProfileWords(languages ?? words.locale).checks);
</script>

<div data-check="refused">
  <Tile title={w.picture} {actions}>
    <p>{w.pictureReasons[reason]}{#if keeps}{" " + w.keeps}{/if}</p>
  </Tile>
</div>

<style>
  div { width: min(100%, var(--card-width-tablet)); }
  p { margin: 0; }
</style>
