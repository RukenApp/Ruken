<!-- A try link opened by someone who isn't a playtester, over the game's Not out yet page (game.html#soon.trylink). -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import { together } from "../../lib/words/together.ts";
  let {
    game,
    maker,
    asks,
    pending = false,
    failed = false,
    onask,
    onclose,
  }: {
    game: string;
    maker: string;
    /** Whether this person may ask the maker now. */ asks: boolean;
    pending?: boolean;
    failed?: boolean;
    onask: () => void;
    onclose: () => void;
  } = $props();
  const words = getWords(),
    w = pickTryWords(words.locale);
  let language = $state(false);
</script>

<Card open look="solid" title={w.only} busy={pending} onlanguage={() => (language = true)} {onclose}>
  <p>{together(w.soon(game), asks && w.ask(maker))}</p>
  {#if failed}<p role="alert">{words.common.didntSave}</p>{/if}
  {#snippet actions()}
    {#if asks}
      <Button wide data-pad-first="" state={pending ? "busy" : "rest"} onclick={onask}>
        <Icon name="pad" />{w.asking}
      </Button>
      <Button wide variant="quiet" disabled={pending} onclick={onclose}>{w.see}</Button>
    {:else}<Button wide data-pad-first="" onclick={onclose}>{w.see}</Button>{/if}
  {/snippet}
</Card>
{#if language}<LanguagePicker solid bind:open={language} />{/if}
