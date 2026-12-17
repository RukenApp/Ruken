<!-- A person or studio in a list (components.md section 6): face, name, address, tick, Follow. Followers, friends,
     team, staff, search results. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import FollowButton from "./FollowButton.svelte";
  import VerifiedTick from "./VerifiedTick.svelte";

  let {
    name,
    plain = false,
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
    <Face src={face} {name} />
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
  .person { display: flex; align-items: center; gap: var(--space-2); min-height: var(--target-big); border-top: var(--thin-line) solid var(--wash); }
  .who { display: flex; align-items: center; gap: var(--space-3); flex: 1; min-width: 0; min-height: var(--target); padding: var(--space-2); border: 0; border-radius: var(--radius-field); background: none; color: var(--chalk); text-align: left; cursor: pointer; }
  div.who { cursor: auto; }
  .words { display: grid; gap: var(--space-1); min-width: 0; font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text); }
  .words b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .words span { overflow: hidden; color: var(--sage); font-size: var(--text-sm); text-overflow: ellipsis; white-space: nowrap; }
</style>
