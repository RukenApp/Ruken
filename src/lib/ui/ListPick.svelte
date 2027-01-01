<!-- One list of our own behind a button, never the device's (components.md section 5): BirthdayField's month, day and
     year, and TimePicker's hour, minute and AM or PM are each one of these. Not a block of its own in the map: a part of
     those two. The list opens over everything, a card included (the top layer, from inside the card, so a modal card
     does not shut it away), and holds the keys and the gamepad while open: up and down move through it, the bottom
     button or Enter picks, Back or Escape closes the list and leaves the card open. A closed list lets up and down pass,
     so the pad moves on to the next field. -->
<script lang="ts">
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import { giveFocus } from "./give-focus.ts";
  import { hideOnTop, showOnTop } from "./on-top.ts";

  let {
    label,
    choices,
    value = $bindable(""),
    onopen,
    onpick,
    describedby,
  }: {
    label: string;
    choices: { value: string; label: string }[];
    value?: string;
    onopen?: () => void;
    onpick?: (value: string) => void;
    /** The id of the line under it that says what is wrong. */
    describedby?: string;
  } = $props();

  const id = $props.id();
  const shown = $derived(choices.find(choice => choice.value === value)?.label);
  let open = $state(false);
  let byPointer = $state(false);
  let button: HTMLButtonElement | undefined = $state();
  let list: HTMLElement | undefined = $state();
  let place = $state({ left: 0, top: 0, width: 0, height: 0, up: false });
  // A close by a key a moment ago, so the card's own close that some browsers send for the same Escape is not obeyed.
  let closedAt = 0;

  const items = () => [...(list?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];

  async function show(): Promise<void> {
    if (!button || !list) return;
    const box = button.getBoundingClientRect();
    const most = Math.min(list.scrollHeight || innerHeight, innerHeight * 0.5);
    const below = innerHeight - box.bottom;
    const up = below < most && box.top > below;
    place = { left: box.left, top: up ? box.top : box.bottom, width: box.width, height: Math.max(below, box.top), up };
    showOnTop(list);
    open = true;
    await tick();
    const at = items().find(item => item.getAttribute("aria-selected") === "true") ?? items()[0];
    giveFocus(at, { focusVisible: !byPointer });
    at?.scrollIntoView({ block: "nearest" });
  }

  function hide(back = true): void {
    if (!open) return;
    open = false;
    closedAt = performance.now();
    if (list) hideOnTop(list);
    if (back) button?.focus();
  }

  function pick(next: string): void {
    value = next;
    onpick?.(next);
    hide();
  }

  function keys(event: KeyboardEvent): void {
    const all = items();
    const here = all.indexOf(document.activeElement as HTMLElement);
    const go = (to: number) => {
      const next = all[Math.min(all.length - 1, Math.max(0, to))];
      next?.focus();
      next?.scrollIntoView({ block: "nearest" });
    };
    if (event.key === "ArrowDown") go(here + 1);
    else if (event.key === "ArrowUp") go(here - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(all.length - 1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      // The list keeps the ring while it is open.
    } else if (event.key === "Escape") hide();
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  // While open: Back on the pad (the card's cancel) closes the list, not the card; a press outside, a scroll of the
  // page or a turn of the screen closes it without moving the focus.
  $effect(() => {
    if (!open || !button) return;
    const card = button.closest("dialog");
    const cancel = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      hide();
    };
    const outside = (event: Event) => {
      const target = event.target as Node;
      // In a layer of its own the list has the whole press, so that its click can't land on the button behind and open it again.
      if (event.type === "pointerdown" && target === list?.closest(".rk-on-top")) return;
      if (!list?.contains(target) && !button?.contains(target)) hide(false);
    };
    const scrolled = (event: Event) => {
      if (!list?.contains(event.target as Node)) hide(false);
    };
    card?.addEventListener("cancel", cancel, { capture: true });
    addEventListener("pointerdown", outside, { capture: true });
    addEventListener("click", outside, { capture: true });
    addEventListener("scroll", scrolled, { capture: true });
    addEventListener("resize", () => hide(false), { once: true });
    return () => {
      card?.removeEventListener("cancel", cancel, { capture: true });
      removeEventListener("pointerdown", outside, { capture: true });
      removeEventListener("click", outside, { capture: true });
      removeEventListener("scroll", scrolled, { capture: true });
    };
  });

  // Just after a key closed the list, the card ignores the same Escape.
  $effect(() => {
    if (!button) return;
    const card = button.closest("dialog");
    const late = (event: Event) => {
      if (performance.now() - closedAt < 150) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    card?.addEventListener("cancel", late, { capture: true });
    return () => card?.removeEventListener("cancel", late, { capture: true });
  });
</script>

<div class="pick" data-state={open ? "open" : value === "" ? "none" : "picked"}>
  <button
    bind:this={button}
    type="button"
    class="rk-pick rk-field"
    aria-label={shown ? `${label}, ${shown}` : label}
    aria-haspopup={onopen ? "dialog" : "listbox"}
    aria-expanded={open}
    aria-controls={id}
    aria-describedby={describedby}
    data-pointer={byPointer ? "" : undefined}
    onpointerdown={() => (byPointer = true)}
    onkeydown={() => (byPointer = false)}
    onclick={onopen ?? (() => (open ? hide() : show()))}
  >
    <span class="words" class:quiet={shown === undefined}>{shown ?? label}</span><Icon name="down" size="small" />
  </button>
  {#if !onopen}
    <div
      bind:this={list}
      {id}
      class="rk-pick-list"
      class:up={place.up}
      popover="manual"
      role="listbox"
      aria-label={label}
      tabindex="-1"
      data-pad-scope={open ? "" : undefined}
      style:left="{place.left}px"
      style:top="{place.top}px"
      style:min-width="{place.width}px"
      style:max-height="min(var(--list-height), {place.height}px - var(--space-4))"
      onkeydown={keys}
      onfocusout={event => {
        const to = event.relatedTarget as Node | null;
        if (to !== null && !list?.contains(to) && to !== button) hide(false);
      }}
    >
      {#each choices as choice (choice.value)}
        <button
          type="button"
          role="option"
          class="rk-pick-item"
          aria-selected={choice.value === value}
          onclick={() => pick(choice.value)}
        >
          {choice.label}{#if choice.value === value}<Icon name="check" size="small" />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .pick {
    min-width: 0;
  }
  .rk-pick {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--field-height);
    padding: 0 var(--space-3) 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    font: var(--weight-text) var(--text-lg) / 1 var(--font-text);
    cursor: pointer;
  }
  .rk-pick[data-pointer]:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 var(--line) var(--field-edge);
  }
  .rk-pick:not(:lang(en)) {
    font-size: var(--text-md);
  }
  .words {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rk-pick-list {
    position: fixed;
    inset: auto;
    margin: var(--space-1) 0 0;
    display: none;
    flex-direction: column;
    overflow: auto;
    padding: var(--space-1);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
    box-shadow: var(--card-shadow);
    animation: rk-appear var(--move-quick);
  }
  /* Two rules: a browser that doesn't know the first drops it whole. The second is all `:global`, or Svelte takes it out: here the list
     never lies in that layer, only `showOnTop` puts it there. */
  .rk-pick-list:popover-open {
    display: flex;
  }
  :global(.rk-on-top > .rk-pick-list.rk-pick-list) {
    display: flex;
  }
  .up {
    translate: 0 -100%;
    margin: calc(var(--space-1) * -1) 0 0;
  }
  .rk-pick-item {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  /* The lit choice is drawn by its fill, for keys, the pad and a finger alike, so no ring on top of it. */
  .rk-pick-item:focus-visible {
    outline: none;
    box-shadow: none;
  }
  .rk-pick-item:focus,
  .rk-pick-item:hover {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .rk-pick {
      min-height: var(--field-height-phone);
      font-size: var(--text-md);
    }
  }
</style>
