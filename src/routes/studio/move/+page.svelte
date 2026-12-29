<script lang="ts">
  import { MoveGame } from "../../../features/studio/studio.browser.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMovesWords } from "../../../lib/words/moves/index.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><title>{pickMovesWords(getWords().locale).title}</title></svelte:head>
<MoveGame games={data.games} studios={data.studios} to={data.to} />
