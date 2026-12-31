<!-- The question before a game is first sent (docs/features.md): whether it is theirs to put on Ruken. Reference: Linktree. -->
<script lang="ts">
  import TickBox from "../../lib/ui/TickBox.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";

  let {
    mine = $bindable(false),
    missed = false,
  }: { mine?: boolean; /** They pressed Send without it. */ missed?: boolean } = $props();
  const { theirs: w } = pickMakerWords(getWords().locale).studio;
</script>

<div class="group" data-mine>
  <p>{w.ask}</p>
  <TickBox label={w.yes} bind:checked={mine} error={missed && !mine ? w.needed : undefined} />
</div>
