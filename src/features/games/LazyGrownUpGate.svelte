<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { loadGrownUpGate } from "./games.browser.ts";

  let props: ComponentProps<Awaited<ReturnType<typeof loadGrownUpGate>>> = $props();
  const words = getWords();
  let tries = $state(0);
</script>

{#key tries}
  {#await loadGrownUpGate()}
    <Card open title={words.ageCheck.title} onclose={props.onclose}><Spinner /></Card>
  {:then GrownUpGate}
    <GrownUpGate {...props} />
  {:catch}
    <Card open title={words.ageCheck.title} onclose={props.onclose}>
      <p role="alert">{words.buy.loadFailedLine}</p>
      <Button wide onclick={() => tries++}>{words.common.tryAgain}</Button>
    </Card>
  {/await}
{/key}
