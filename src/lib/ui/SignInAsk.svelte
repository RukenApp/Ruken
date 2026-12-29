<!-- "Sign in first" (components.md section 3): the one card every signed-out tap opens on the feed, game, profile,
     Join and Studio. Sign in or Make an account; the page remembers where to return, and `line` says what the tap
     was for when that helps ("Then Frog Island stays with your account"). -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import { page } from "$app/state";
  import { getWords } from "./words.ts";
  import { pickInviteWords } from "../words/invites/index.ts";
  import { together } from "../words/together.ts";

  const words = getWords(), iv = pickInviteWords(words.locale);

  let {
    open = $bindable(false),
    feed=false,
    line = words.signInAsk.line,
    onsignin,
    onmake,
    onclose,
  }: { open?: boolean; feed?:boolean; line?: string; onsignin?: () => void; onmake?: () => void; onclose?: () => void } = $props();
</script>

<Card bind:open title={page.data.waiting ? iv.waiting.title : words.signInAsk.title} look="card" {onclose}>
  {#if feed}<div class="marks">{#each ["heart","save","repost","you"] as name (name)}<Icon name={name as "heart"|"save"|"repost"|"you"}/>{/each}</div>{/if}
  <!-- Someone on the wait list has an account already, so there is nothing to sign in to yet. -->
  <p data-state={page.data.waiting ? "waiting" : "ask"}>{page.data.waiting ? together(iv.waiting.few, iv.waiting.now) : feed?words.feed.ask:line}</p>
  {#if page.data.inviteOnly && !page.data.waiting}<p>{together(iv.only, iv.sent)}</p>{/if}
  {#snippet actions()}
    {#if page.data.waiting}
      <Button wide onclick={() => { open = false; onclose?.(); }}>{words.gettingIn.clips}</Button>
    {:else}
      <div class="pair">
        <Button wide onclick={onsignin}>{words.common.signIn}</Button>
        <Button wide variant="quiet" onclick={onmake}>{page.data.inviteOnly ? iv.join : words.signInAsk.make}</Button>
      </div>
    {/if}
  {/snippet}
</Card>

<style>
  .marks { display: flex; gap: var(--space-4); justify-content: flex-start; color: var(--pay-light); }
  .pair { display: grid; gap: var(--space-2); }
  @media (orientation: landscape) and (max-height: 22rem) {
    .pair { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
