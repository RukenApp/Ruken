<!-- YouTube Studio's channel notice, profile.html .picno. Said to a page's owner while Ruken has it down. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { loadLookAgain } from "../actions/actions.browser.ts";

  let { reason, languages }: { reason: string; languages?: readonly string[] } = $props();
  const words = getWords();
  const w = $derived(pickProfileWords(languages ?? words.locale).takenDown);
  const why = $derived(Object.hasOwn(w.reasons, reason) ? w.reasons[reason as keyof typeof w.reasons] : w.reasons.other);
</script>

<div data-page-down={reason}>
  <Tile title={w.title}><p>{why}</p><p>{w.line}</p><div class="look">{#await loadLookAgain() then LookAgain}<LookAgain kind="page" />{/await}</div></Tile>
</div>

<style>
  div { width: min(100%, var(--card-width-tablet)); }
  p { margin: 0; }
  /* Room for its button, as in RefusedPicture.svelte. */
  .look { min-height: var(--target-small); }
</style>
