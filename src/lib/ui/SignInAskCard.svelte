<!-- "Sign in first" (components.md section 3): the one card every signed-out tap opens on the feed, game, profile,
     Join and Studio. Sign in or Make an account; the page remembers where to return, and `line` says what the tap
     was for when that helps ("Then Frog Island stays with your account"). -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    line = words.signInAsk.line,
    onsignin,
    onmake,
    onclose,
  }: { open?: boolean; line?: string; onsignin?: () => void; onmake?: () => void; onclose?: () => void } = $props();
</script>

<Card bind:open title={words.signInAsk.title} look="confirm" {onclose}>
  <p data-state="ask">{line}</p>
  {#snippet actions()}
    <Button wide onclick={onsignin}>{words.common.signIn}</Button>
    <Button wide variant="quiet" onclick={onmake}>{words.signInAsk.make}</Button>
  {/snippet}
</Card>
