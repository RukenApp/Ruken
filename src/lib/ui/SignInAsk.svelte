<!-- "Sign in first" (components.md section 3): the one card every signed-out tap opens on the feed, game, profile,
     Join and Studio. Sign in or Make an account; the page remembers where to return, and `line` says what the tap
     was for when that helps ("Then Frog Island stays with your account"). -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import { page } from "$app/state";
  import { getWords } from "./words.ts";

  const words = getWords();
  /** While Ruken is invite only, and for someone on its wait list. */
  const beta = $derived(page.data.beta),
    waiting = $derived(page.data.waiting ? beta?.waiting : undefined);

  let {
    open = $bindable(false),
    feed = false,
    line = words.signInAsk.line,
    onsignin,
    onmake,
    onclose,
  }: {
    open?: boolean;
    feed?: boolean;
    line?: string;
    onsignin?: () => void;
    onmake?: () => void;
    onclose?: () => void;
  } = $props();
</script>

<Card bind:open title={waiting ? waiting.title : words.signInAsk.title} look="card" {onclose}>
  {#if feed}<div class="marks">
      {#each ["heart", "save", "repost", "you"] as name (name)}<Icon
          name={name as "heart" | "save" | "repost" | "you"}
        />{/each}
    </div>{/if}
  <!-- Someone on the wait list has an account already, so there is nothing to sign in to yet. -->
  <p data-state={waiting ? "waiting" : "ask"}>{waiting ? waiting.line : feed ? words.feed.ask : line}</p>
  {#if beta && !waiting}<p>{beta.ask}</p>{/if}
  {#snippet actions()}
    {#if waiting}
      <Button
        wide
        onclick={() => {
          open = false;
          onclose?.();
        }}
      >
        {words.gettingIn.clips}
      </Button>
    {:else}
      <div class="pair">
        <!-- While Ruken is invite only most people here have no account, so the way to one comes first. -->
        {#if beta}<Button wide onclick={onmake}>{beta.join}</Button>{/if}
        <Button wide variant={beta ? "quiet" : undefined} onclick={onsignin}>{words.common.signIn}</Button>
        {#if !beta}<Button wide variant="quiet" onclick={onmake}>{words.signInAsk.make}</Button>{/if}
      </div>
    {/if}
  {/snippet}
</Card>

<style>
  .marks {
    display: flex;
    gap: var(--space-4);
    justify-content: flex-start;
    color: var(--pay-light);
  }
  .pair {
    display: grid;
    gap: var(--space-2);
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 22rem) {
    .pair {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
