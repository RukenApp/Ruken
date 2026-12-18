<!-- "Sign in first" (components.md section 3): the one card every signed-out tap opens on the feed, game, profile,
     Join and Studio. Sign in or Make an account; the page remembers where to return, and `line` says what the tap
     was for when that helps ("Then Frog Island stays with your account"). -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    feed=false,
    line = words.signInAsk.line,
    onsignin,
    onmake,
    onclose,
  }: { open?: boolean; feed?:boolean; line?: string; onsignin?: () => void; onmake?: () => void; onclose?: () => void } = $props();
</script>

<Card bind:open title={words.signInAsk.title} look="card" {onclose}>
  {#if feed}<div class="marks">{#each ["heart","save","repost","you"] as name (name)}<Icon name={name as "heart"|"save"|"repost"|"you"}/>{/each}</div>{/if}
  <p data-state="ask">{feed?words.feed.ask:line}</p>
  {#snippet actions()}
    <div class="pair">
      <Button wide onclick={onsignin}>{words.common.signIn}</Button>
      <Button wide variant="quiet" onclick={onmake}>{words.signInAsk.make}</Button>
    </div>
  {/snippet}
</Card>

<style>
  .marks { display: flex; gap: var(--space-4); justify-content: flex-start; color: var(--pay-light); }
  .pair { display: grid; gap: var(--space-2); }
  @media (orientation: landscape) and (max-height: 22rem) {
    .pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
