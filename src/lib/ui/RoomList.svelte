<!-- The staff portal's own left list (components.md section 2): Look up, the rooms with their counts, and who you are
     at the foot. From 1000 px wide it always shows; on phones and tablets it slides in from a Rooms button over a Dim.
     The page passes only the rooms this person's job can open. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import CountBadge from "./CountBadge.svelte";
  import Dim from "./Dim.svelte";
  import HintRow from "./HintRow.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import type { IconName } from "./icons.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    rooms,
    current,
    who,
    foot,
    title = words.rooms.label,
    opener,
    open = $bindable(false),
    onpick,
    onlookup,
  }: {
    /** A room with an address is a link. */
    /** `line` is a few words under the name, for a room that can't wait. */
    rooms: { id: string; label: string; count: number; line?: string; icon?: IconName; href?: string }[];
    current?: string;
    who?: { name: string; job: string };
    /** In place of `who`, for a page that opens something from there. */
    foot?: Snippet;
    /** What the list is called where it always shows. Slid in, it is called Rooms. */
    title?: string;
    /** The page's own Rooms button, which the focus goes back to; null until it is pressed. Without one the list draws its own. */
    opener?: HTMLElement | null;
    open?: boolean;
    onpick?: (id: string) => void;
    onlookup?: () => void;
  } = $props();

  let own: HTMLButtonElement | undefined = $state();
  let list: HTMLElement | undefined = $state();

  const close = async () => {
    if (!open) return;
    open = false;
    // Back to the Rooms button, where the person was, once it can take the focus again.
    await tick();
    (opener ?? own)?.focus();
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

{#snippet inside(room: (typeof rooms)[number])}
  {#if room.icon}<Icon name={room.icon} size="small" />{/if}<span class="name">{room.label}{#if room.line}<small>{room.line}</small>{/if}</span><CountBadge count={room.count} />
{/snippet}

{#if opener === undefined}
  <button bind:this={own} class="opener" type="button" inert={open} aria-expanded={open} onclick={() => (open = true)}><Icon name="rooms" size="small" />{words.rooms.open}</button>
{/if}
{#if open}<span class="phone-dim"><Dim onclick={close} /></span>{/if}
<!-- Escape, and the gamepad's Back (which offers Escape inside a part that holds the focus), close the list. -->
<svelte:window
  onkeydown={(event) => {
    if (event.key === "Escape") void close();
  }}
/>
<nav
  bind:this={list}
  class="rooms" class:open aria-label={words.rooms.label} data-state={open ? "open" : "closed"} data-pad-menubar="" data-pad-scope={open ? "" : undefined}>
  <div class="head"><b class="title">{title}</b><b class="close">{words.rooms.open}</b><span class="close"><IconButton icon="close" size="small" label={words.common.close} onclick={close} /></span></div>
  {#if onlookup}<button class="room look" type="button" onclick={onlookup}><Icon name="search" size="small" />{words.rooms.lookUp}</button>{/if}
  {#each rooms as room (room.id)}
    {@const said = {
      class: ["room", room.id === current && "on"], "aria-current": room.id === current ? "page" as const : undefined,
      "aria-label": [room.count > 0 ? words.rooms.withCount(room.label, room.count) : room.label, room.line].filter(Boolean).join(", "), onclick: () => pick(room.id),
    }}
    {#if room.href}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
      <a href={room.href} {...said}>{@render inside(room)}</a>
    {:else}<button type="button" {...said}>{@render inside(room)}</button>{/if}
  {/each}
  <div class="foot">
    {#if foot}{@render foot()}{:else if who}<p class="who"><b>{who.name}</b><span>{who.job}</span></p>{/if}
    {#if open}<HintRow />{/if}
  </div>
</nav>

<style>
  .opener { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--target); padding: 0 var(--space-4); border: 0; border-radius: var(--radius-button); background: var(--felt-raised); color: var(--chalk); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); cursor: pointer; }
  .rooms { position: fixed; z-index: var(--layer-card); top: 0; bottom: 0; left: 0; display: none; flex-direction: column; gap: var(--space-1) var(--space-2); width: min(var(--rooms-width), 100% - var(--space-7)); padding: 0 var(--space-3) var(--space-3); overflow: auto; background: var(--felt); }
  .rooms.open { display: flex; }
  .title { display: none; }
  .head, .room { flex: none; }
  .head { position: sticky; top: 0; z-index: var(--layer-top); display: flex; align-items: center; justify-content: space-between; min-height: var(--top-row-height); margin-bottom: var(--space-1); padding-left: var(--space-3); background: var(--felt); font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text); }
  .room { display: flex; align-items: center; gap: var(--space-3); min-height: var(--target-small); padding: 0 var(--space-3); border: 0; border-radius: var(--radius-chip); background: none; color: var(--chalk); font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); text-align: left; text-decoration: none; cursor: pointer; }
  .room :global(.icon) { color: var(--sage); }
  .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .name small { display: block; color: var(--coral-light); font-size: var(--text-sm); }
  .look { background: var(--felt-raised); margin-bottom: var(--space-2); }
  .on { background: var(--felt-raised); box-shadow: inset var(--ring-width) 0 0 var(--pay-light); }
  .on :global(.icon) { color: var(--pay-light); }
  .foot { display: grid; margin-top: auto; gap: var(--space-2); padding-top: var(--space-2); }
  .who { display: grid; gap: var(--space-1); margin: 0; padding: var(--space-3); font: var(--weight-text) var(--text-sm) / var(--line-tight) var(--font-text); color: var(--sage); }
  .who b { color: var(--chalk); font-weight: var(--weight-strong); }
  @media (max-width: 62.49rem) and (max-height: 31.25rem) {
    .rooms.open { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: start; width: min(var(--card-width-sideways), 100% - var(--space-7)); }
    .head, .look, .foot { grid-column: 1 / -1; }
    .head { min-height: var(--target); }
  }
  @media (min-width: 62.5rem) {
    .opener, .phone-dim, .close { display: none; }
    .title { display: block; }
    .rooms { position: sticky; display: flex; width: var(--rooms-width); height: 100vh; z-index: auto; border-right: var(--thin-line) solid var(--wash); }
  }
</style>
