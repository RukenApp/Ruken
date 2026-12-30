<!-- Xbox Game Pass, studio.html#sentback: what waits for an Owner, or why one sent it back -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import type { OwnerAsk } from "../games/games.browser.ts";

  let { asked }: { asked?: { edits: boolean; waits?: boolean; ask: Pick<OwnerAsk, "back"> | null } | null } = $props();
  const w = pickChangesWords(getWords().locale);
</script>

{#if asked?.ask?.back}
  <div class="panel group" data-owner-said>
    <h2>{w.mine.back(asked.ask.back.by)}</h2>
    <p>{asked.ask.back.words}</p>
  </div>
{:else if asked?.waits}
  <p data-owner-said>{w.needs}</p>
{/if}
