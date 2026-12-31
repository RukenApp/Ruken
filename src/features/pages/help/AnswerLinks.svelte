<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Row from "../../../lib/ui/Row.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHelpWords } from "../../../lib/words/help/index.ts";
  import { answerLink, type Article, type Topic } from "./articles.ts";

  let {
    ids,
    from,
    preview = false,
  }: { ids: readonly Article[]; from?: Topic | "get-your-game-on-ruken"; preview?: boolean } = $props();
  const w = pickHelpWords(getWords().locale);
</script>

<div class="rows">
  {#each ids as id (id)}
    {@const answer = w.answers[id]}
    <a class="rk-row" href={resolve(answerLink(id, from) as PathnameWithSearchOrHash)}>
      <Row title={answer.title} line={preview ? answer.lines[0] : undefined} /><Icon name="next" size="small" />
    </a>
  {/each}
</div>
