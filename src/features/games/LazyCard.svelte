<!-- A card whose code comes with the press that needs it: a spinner until then, and a way to try again when it doesn't come. -->
<script lang="ts" generics="T">
  import type { Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { tryAgain } from "../../lib/ui/try-again.ts";

  let {
    load,
    title,
    onclose,
    children,
  }: { load: () => Promise<T>; title: string; onclose: (() => void) | undefined; children: Snippet<[T]> } = $props();
  const words = getWords();
  let tries = $state(0);
</script>

{#key tries}
  {#await load()}
    <Card open {title} {onclose}><Spinner /></Card>
  {:then piece}
    {@render children(piece)}
  {:catch}
    <Card open {title} {onclose}>
      <p role="alert">{words.buy.loadFailedLine}</p>
      <Button wide onclick={() => tryAgain(() => tries++)}>{words.common.tryAgain}</Button>
    </Card>
  {/await}
{/key}
