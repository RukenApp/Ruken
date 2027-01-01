<!-- Instagram, "Switched account": this page shows another account than the one in use now, so its last press did nothing. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickUsingWords } from "../../lib/words/using/index.ts";

  let { open = $bindable(true), reload = () => location.reload() }: { open?: boolean; reload?: () => void } = $props();
  const { changed } = pickUsingWords(getWords().locale);
</script>

<Card bind:open title={changed.title} look="confirm">
  <p>{changed.line}</p>
  {#snippet actions()}<Button wide onclick={reload}>{changed.go}</Button>{/snippet}
</Card>
