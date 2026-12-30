<!-- A person or studio in a list (components.md section 6): face, name, address, tick, Follow. Followers, friends,
     team, staff, search results. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import FollowButton from "./FollowButton.svelte";
  import VerifiedTick from "./VerifiedTick.svelte";

  let {
    name,
    plain = false,
    initial = false,
    address,
    face,
    tick,
    following,
    state = "rest",
    onfollow,
    onclick,
  }: {
    name: string;
    plain?: boolean;
    initial?: boolean;
    address: string;
    face?: string;
    tick?: "maker" | "studio";
    /** Leave out for your own row, which has no Follow. */
    following?: boolean;
    state?: "rest" | "saving" | "failed";
    onfollow?: () => void;
    onclick?: () => void;
  } = $props();
</script>

<div class="person" data-state={following === undefined ? "self" : following ? "following" : "follow"}>
  {#snippet person()}
    {#if initial && !face}
      <span class="initial" aria-hidden="true">{Array.from(name)[0]}</span>
    {:else}
      <Face src={face} {name} />
    {/if}
    <span class="words"><b>{name}</b><span>{address}</span></span>
  {/snippet}
  {#if plain}
    <div class="who">{@render person()}</div>
  {:else}
    <button type="button" class="who" {onclick}>{@render person()}</button>
  {/if}
  {#if tick}<VerifiedTick kind={tick} />{/if}
  {#if following !== undefined}<FollowButton {following} {state} onclick={onfollow} />{/if}
</div>

<style>
  .initial {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--face);
    height: var(--face);
    border-radius: var(--radius-box);
    background: var(--wash);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .person {
    display: flex;
    flex-wrap: wrap;
    padding-block: var(--space-2);
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-big);
    border-top: var(--thin-line) solid var(--wash);
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    flex: 1 1 11rem;
    min-width: 0;
    min-height: var(--target);
    padding: var(--space-1);
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    text-align: left;
    cursor: pointer;
  }
  div.who {
    cursor: auto;
  }
  .words {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .words b,
  .words span {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .words span {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .person > :global(.follow) {
    margin-left: auto;
  }
</style>
