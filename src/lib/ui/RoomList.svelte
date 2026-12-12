<!-- The staff portal's own left list (components.md section 2): Look up, the rooms with their counts, and who you are
     at the foot. On a computer it always shows; on phones and tablets it slides in from a Rooms button over a Dim.
     The page passes only the rooms this person's job can open. -->
<script lang="ts">
  import CountBadge from "./CountBadge.svelte";
  import Dim from "./Dim.svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    rooms,
    current,
    who,
    open = $bindable(false),
    onpick,
    onlookup,
  }: {
    rooms: { id: string; label: string; count: number }[];
    current?: string;
    who: { name: string; job: string };
    open?: boolean;
    onpick?: (id: string) => void;
    onlookup?: () => void;
  } = $props();

  let opener: HTMLButtonElement | undefined = $state();
  let list: HTMLElement | undefined = $state();

  const close = () => {
    if (!open) return;
    open = false;
    // Back to the Rooms button, where the person was, once it can take the focus again.
    queueMicrotask(() => opener?.focus());
  };
  const pick = (id: string) => {
    open = false;
    onpick?.(id);
  };

  // Opening on a phone or tablet moves the focus into the list, so keys and the gamepad carry on from there.
  $effect(() => {
    if (open && list !== undefined && getComputedStyle(list).position === "fixed")
      (list.querySelector<HTMLElement>(".room.on") ?? list.querySelector<HTMLElement>(".room"))?.focus();
  });
</script>

<button bind:this={opener} class="opener" type="button" inert={open} aria-expanded={open} onclick={() => (open = true)}><Icon name="bars" size="small" />{words.rooms.open}</button>
{#if open}<span class="phone-dim"><Dim onclick={close} /></span>{/if}
<!-- Escape, and the gamepad's Back (which offers Escape inside a part that holds the focus), close the list. -->
<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape") close();
  }}
/>
<nav
  bind:this={list}
  class="rooms" class:open aria-label={words.rooms.label} data-state={open ? "open" : "closed"} data-pad-scope={open ? "" : undefined}>
  <button class="room look" type="button" onclick={onlookup}><Icon name="search" size="small" />{words.rooms.lookUp}</button>
  {#each rooms as room (room.id)}
    <button class="room" class:on={room.id === current} type="button" aria-current={room.id === current ? "page" : undefined} aria-label={room.count > 0 ? words.rooms.withCount(room.label, room.count) : room.label} onclick={() => pick(room.id)}>
      <span class="name">{room.label}</span><CountBadge count={room.count} />
    </button>
  {/each}
  <p class="who"><b>{who.name}</b><span>{who.job}</span></p>
</nav>

<style>
  .opener { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--target); padding: 0 var(--space-4); border: 0; border-radius: var(--radius-button); background: var(--felt-raised); color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); cursor: pointer; }
  .rooms { position: fixed; z-index: var(--layer-card); top: 0; bottom: 0; left: 0; display: none; flex-direction: column; gap: var(--space-1); width: min(var(--rooms-width), 100% - var(--space-7)); padding: var(--space-4); overflow: auto; background: var(--felt); }
  .rooms.open { display: flex; }
  .room { display: flex; align-items: center; gap: var(--space-3); min-height: var(--target-small); padding: 0 var(--space-3); border: 0; border-radius: var(--radius-chip); background: none; color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); text-align: left; cursor: pointer; }
  .name { flex: 1; }
  .look { background: var(--felt-raised); margin-bottom: var(--space-2); }
  .on { background: var(--felt-deep); color: var(--pay-light); }
  .who { display: grid; gap: var(--space-1); margin: auto 0 0; padding: var(--space-3); font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text); color: var(--sage); }
  .who b { color: var(--chalk); font-weight: var(--weight-strong); }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .opener, .phone-dim { display: none; }
    .rooms { position: sticky; display: flex; height: 100vh; z-index: auto; }
  }
</style>
