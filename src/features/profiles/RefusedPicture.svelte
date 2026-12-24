<!-- YouTube Studio's channel notice, profile.html .picno. A new picture we couldn't use, said to its owner. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { loadLookAgain } from "../actions/actions.browser.ts";
  import type { RefusalReason } from "./ports.ts";

  let { kind, reason, keeps, languages, actions }: {
    kind: "photo" | "banner"; reason: RefusalReason;
    /** An older picture is still up. */
    keeps: boolean;
    languages?: readonly string[]; actions?: Snippet;
  } = $props();
  const words = getWords();
  const w = $derived(pickProfileWords(languages ?? words.locale).checks);
</script>

<div data-check="refused">
  <Tile title={w.refused[kind]} {actions}>
    <p>{w.pictureReasons[reason]}{#if keeps}{" " + w.keeps[kind]}{/if}</p>
    <div class="look">{#await loadLookAgain() then LookAgain}<LookAgain {kind} />{/await}</div>
  </Tile>
</div>

<style>
  div { width: min(100%, var(--card-width-tablet)); }
  p { margin: 0; }
  /* Its button comes after the page and keeps its room until then, so what is under it never moves as it is pressed. */
  .look { min-height: var(--target-small); }
</style>
