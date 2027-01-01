<!-- The one thing that opens over a page (components.md section 3): a top row (Back when it has a step before it, the
     title, Language, Close), the content, then a bottom row of actions that stays in view however long the content is.
     It rises from the bottom edge on an upright phone and sits in the middle everywhere else. Cards stack by Back,
     never on top of each other; one that holds typed words asks Leave without saving? before it closes. Its state is
     the Card machine's (src/lib/machines/card.ts). A native modal dialog, so the gamepad layer keeps the ring inside it
     and its Back closes it, as Escape does. Reference: Game Pass (one card, one main action). -->
<script lang="ts" module>
  /** What opened a card whose next step is taking its place right now. By then the button that was pressed is gone, so the next one can't tell. */
  let before: { opener: Element | null; holder: Element | null } | undefined;
</script>

<script lang="ts">
  import { tick, untrack, type Snippet } from "svelte";
  import Button from "./Button.svelte";
  import FocusRing from "./FocusRing.svelte";
  import HintRow from "./HintRow.svelte";
  import Icon from "./Icon.svelte";
  import IconButton from "./IconButton.svelte";
  import LanguageButton from "./LanguageButton.svelte";
  import { card, type CardState } from "../machines/card.ts";
  import { CONTROLS, PAD_KEYS, type PadKeys } from "../pad/pad-focus.ts";
  import { last } from "./pressed.ts";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  type Look = "card" | "done" | "confirm" | "glass" | "solid";
  type CardEvent = keyof (typeof card.table)[CardState];

  let {
    open = $bindable(false),
    title,
    look = "card",
    busy = false,
    holdsWords = false,
    asking = false,
    beside = false,
    scrolls = false,
    lightFields = false,
    near,
    onback,
    onlanguage,
    onclose,
    children,
    actions,
  }: {
    open?: boolean;
    title: string;
    look?: Look;
    busy?: boolean;
    holdsWords?: boolean;
    /** For the catalogue: opens already asking Leave without saving?, as a close with typed words does. */
    asking?: boolean;
    /** Sideways, the action row stands beside the content instead of under it: for a card whose content is one wide
     *  picture (GamepadHelpCard) or a long list (`scrolls`), which a short sideways screen has no room for above the row. */
    beside?: boolean;
    /** The content scrolls by itself, between a title and an action row that stay put: for a long list of choices. */
    scrolls?: boolean;
    /** Its text boxes are white, where the mockups draw them so (`.rk-light-fields`, tokens.css). */
    lightFields?: boolean;
    /** On a computer it stands here, in pixels, beside what opened it, and nothing behind it dims. */
    near?: { x: number; y: number };
    onback?: () => void;
    onlanguage?: () => void;
    onclose?: () => void;
    children?: Snippet;
    actions?: Snippet;
  } = $props();

  // Moving a row between pointer down and up can cost it the click.
  let pointing = false;

  // A touch tap can send a compatibility mousedown after pointerup, just before focus moves.
  function startPress(event: MouseEvent): void {
    if (event.button === 0) pointing = true;
  }

  function endPress(): void {
    pointing = false;
  }

  // A control that takes the focus under the button row, which stays stuck to the card's foot, scrolls up clear of it:
  // the person sees the ring, and the gamepad's next move starts from where they see it.
  function clearOfActions(control: Element): void {
    const row = dialog?.querySelector(":scope .actions");
    if (!dialog || !row || row.contains(control) || control === body || !body?.contains(control)) return;
    const box = control.getBoundingClientRect();
    const under = row.getBoundingClientRect(),
      actionsTop = under.top;
    if (body.scrollHeight > body.clientHeight && /auto|scroll/.test(getComputedStyle(body).overflowY)) {
      const view = body.getBoundingClientRect();
      // A row standing beside the list hides none of it.
      const limit = under.left < box.right && under.right > box.left ? Math.min(view.bottom, actionsTop) : view.bottom;
      // Clear of the foot too, where a long list fades out over 20 pixels.
      if (box.bottom + 20 > limit) body.scrollBy({ top: box.bottom + 20 - limit, behavior: "instant" });
      else if (box.top - 8 < view.top) body.scrollBy({ top: box.top - 8 - view.top, behavior: "instant" });
      return;
    }
    const by = box.bottom - actionsTop;
    if (by > 0) dialog.scrollBy({ top: by + 8, behavior: "instant" });
  }

  const machine = card.create();
  let now = $state<CardState>(machine.state);
  machine.subscribe(next => (now = next));
  let dialog: HTMLDialogElement | undefined = $state();
  let opener: Element | null, holder: Element | null;

  // A page that is one card arrives with it. Opened by its script alone, the card came after the page, which stood empty
  // until then. So the server draws it in its place, and the page's own move brings it in (page-moves.ts).
  const onServer = typeof document === "undefined";
  let arrives = $state(
    untrack(() => open) && (onServer || !!document.querySelector('[data-arrives="drawn"], [data-arriving]')),
  );

  /** Takes an arrow only where the drawing has one, so a late or doubled press never throws on a screen. */
  const go = (event: CardEvent) => {
    if (machine.can(event as never)) machine.send(event as never);
  };

  function shut(): void {
    endPress();
    // The browser gives focus back by itself, but not to a button its page has shut away behind the card.
    const away = opener?.closest("[inert]");
    go("close");
    go("leave");
    arrives = false;
    if (dialog?.open) {
      dialog.close();
      // WebKit can refuse to give it back, for the reason in give-focus.ts.
      if (document.activeElement !== holder) giveFocus(holder as HTMLElement | null, { preventScroll: true });
    }
    go("gone");
    open = false;
    onclose?.();
    if (away)
      void tick().then(() => {
        // Where the browser found nothing to give it to, it can still be on what was pressed in here, which is hidden now.
        const left = document.activeElement;
        if (left === document.body || dialog?.contains(left)) giveFocus(opener as HTMLElement, { preventScroll: true });
      });
  }

  /** What had the focus goes with the question, so the card takes it. */
  function stay(): void {
    go("stay");
    void tick().then(() => giveFocus(dialog));
  }

  function askToClose(): void {
    if (busy) return;
    if (now === "asking") return;
    if (holdsWords) go("closeWithWords");
    else shut();
  }

  $effect(() => {
    if (dialog === undefined) return;
    if (open && !dialog.open) {
      holder = document.activeElement;
      opener = holder?.contains(last.button) ? last.button : holder;
      if (before) ({ opener, holder } = before);
      dialog.showModal();
      // The card itself takes the focus as it opens, so no ring shows until a key or the pad moves it.
      dialog.focus();
      go("open");
      if (asking) go("closeWithWords");
    } else if (!open && dialog.open) shut();
  });

  $effect(() => {
    const mine = dialog;
    return () => {
      if (!mine?.open) return;
      before = { opener, holder };
      void tick().then(() => (before = undefined));
    };
  });

  // The typing shape (components.md section 5): with the phone's own keyboard up over a field in the card, the card
  // sits just above the keyboard and shows only its field and button, so both stay in view.
  let keyboardUp = $state(0);
  let typingInside = $state(false);
  $effect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => (keyboardUp = Math.max(0, innerHeight - view.height - view.offsetTop));
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  });
  // The gamepad keyboard (GamepadKeyboard) tells how tall it is while it types into a field of this card.
  let padKeys = $state(0);
  let typedField = $state<Element | null>(null);
  let body: HTMLElement | undefined = $state();
  // Text longer than its room, with no control in it but a box to type in, whose arrows move in what is typed: the content
  // takes the focus, so keys can scroll it.
  let reads = $state(false);
  $effect(() => {
    const box = body;
    if (!scrolls || !box) return;
    // While saving, controls inside an inert group cannot take focus to scroll the card.
    const look = () => {
      reads =
        box.scrollHeight > box.clientHeight + 1 &&
        [...box.querySelectorAll(CONTROLS)].every(one => one.matches("textarea, :disabled") || one.closest("[inert]"));
    };
    const sizes = new ResizeObserver(look);
    const watch = () => {
      for (const part of [box, ...box.children]) sizes.observe(part);
      look();
    };
    const parts = new MutationObserver(watch);
    parts.observe(box, { childList: true, subtree: true, attributeFilter: ["inert", "disabled"] });
    watch();
    return () => {
      sizes.disconnect();
      parts.disconnect();
    };
  });
  $effect(() => {
    const keys = (event: Event) => {
      const { height, field } = (event as CustomEvent<PadKeys>).detail;
      padKeys = field !== null && dialog?.contains(field) ? height : 0;
      if (padKeys > 0) typedField = field;
    };
    addEventListener(PAD_KEYS, keys);
    return () => removeEventListener(PAD_KEYS, keys);
  });
  const typing = $derived(padKeys > 0 || (typingInside && keyboardUp > innerHeight * 0.2));
  const keysUp = $derived(padKeys > 0 ? padKeys : keyboardUp);
  // While typing, the card shows only the part that holds the field (and its action row), so both fit above the keys.
  $effect(() => {
    if (!typing || !body) return;
    const part = [...body.children].find(child => typedField !== null && child.contains(typedField));
    part?.setAttribute("data-typing-field", "");
    return () => part?.removeAttribute("data-typing-field");
  });

  $effect(() => {
    if (onback !== undefined && now === "open") go("step");
    else if (onback === undefined && now === "stacked") go("back");
  });
</script>

<svelte:window
  onpointerup={endPress}
  onmouseup={endPress}
  onpointercancel={endPress}
  onkeydown={endPress}
  onblur={endPress}
  oncontextmenu={endPress}
/>

<dialog
  bind:this={dialog}
  tabindex="-1"
  class="card {look}"
  class:rk-solid={look === "solid"}
  class:rk-glass-heavy={look === "glass"}
  class:typing
  class:rk-light-fields={lightFields}
  class:beside
  class:near={!!near}
  style:--near-x={near && `${near.x}px`}
  style:--near-y={near && `${near.y}px`}
  style:--keyboard-up={typing ? `${keysUp / 16}rem` : undefined}
  onpointerdown={startPress}
  onmousedown={startPress}
  onfocusin={event => {
    // WebKit drops the focus a moment after the card opens when nothing has measured the layout since it moved.
    dialog?.getBoundingClientRect();
    typingInside = (event.target as Element).matches("input, textarea");
    if (typingInside) typedField = event.target as Element;
    if (!pointing) clearOfActions(event.target as Element);
  }}
  onfocusout={() => (typingInside = false)}
  aria-label={now === "asking" ? words.card.leaveTitle : title}
  data-state={now}
  data-arrives={arrives ? (onServer ? "drawn" : "whole") : undefined}
  oncancel={event => {
    event.preventDefault();
    if (now === "asking") stay();
    else askToClose();
  }}
  onclick={event => {
    // The dim is the dialog's backdrop, so a press on it reaches the dialog itself; so does one on the card's own
    // padding. Only a press outside the card's box closes it.
    // The second click of a double one began on what opened the card, and lands on the dim while the card still rises.
    if (event.target !== dialog || dialog === undefined || event.detail > 1) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) askToClose();
  }}
>
  <FocusRing>
    {#if now === "asking"}
      <div class="body middle">
        <h2>{words.card.leaveTitle}</h2>
        <p>{words.card.leaveLine}</p>
      </div>
      <div class="actions">
        <Button wide onclick={shut}>{words.card.leave}</Button>
        <Button wide variant="quiet" data-pad-first="" onclick={stay}>{words.card.keepEditing}</Button>
        <HintRow />
      </div>
    {:else}
      <div class="top">
        {#if onback}<IconButton icon="back" label={words.common.back} onclick={() => onback?.()} />{/if}
        {#if look === "solid"}<LanguageButton current onclick={onlanguage} />{/if}
        {#if look !== "done" && look !== "confirm"}<h2 class="title">{title}</h2>{:else}<span class="title"></span>{/if}
        {#if look !== "solid"}<LanguageButton onCard onclick={onlanguage} />{/if}
        <IconButton icon="close" disabled={busy} label={words.common.close} onclick={askToClose} />
      </div>
      <!-- Only long text that nothing else could scroll takes the focus. While a busy card shuts its controls away, Chromium would stop here too. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        class="body"
        class:scrolls
        data-card-body
        bind:this={body}
        tabindex={reads ? 0 : busy ? -1 : undefined}
        role={reads ? "region" : undefined}
        aria-label={reads ? title : undefined}
        class:middle={look === "done" || look === "confirm"}
      >
        {#if look === "done"}<span class="big"><Icon name="check" size="big" /></span>{/if}
        {#if look === "done" || look === "confirm"}<h2>{title}</h2>{/if}
        {#if children}{@render children()}{/if}
      </div>
      {#if actions}
        <!-- While typing, the keys bring their own hint row; the card's would only take the field's room. -->
        <div class="actions">
          {@render actions()}{#if !typing}<HintRow />{/if}
        </div>
      {/if}
    {/if}
  </FocusRing>
</dialog>

<style>
  .card {
    position: fixed;
    inset: auto 0 0 0;
    z-index: var(--layer-card);
    display: none;
    flex-direction: column;
    gap: var(--space-3);
    width: 100%;
    max-width: 100%;
    max-height: min(94vh, 100vh - var(--window-top));
    margin: 0;
    padding: var(--space-4) var(--space-6) var(--space-6);
    overflow: auto;
    border: 0;
    border-radius: var(--radius-card-phone);
    border-bottom-left-radius: var(--radius-none);
    border-bottom-right-radius: var(--radius-none);
    background: var(--felt);
    color: var(--chalk);
    box-shadow: var(--card-shadow);
    animation: rise var(--move-card) var(--move-ease);
  }
  .card[open] {
    display: flex;
  }
  .card:focus,
  .card:focus-visible {
    outline: none;
  }
  .card::backdrop {
    background: var(--dim);
    animation: rk-appear var(--move-card);
  }
  .card[data-arrives],
  .card[data-arrives]::backdrop {
    animation: none;
  }
  /* Until the page's script opens it, it shows without being open and has no backdrop: this is the same dim. */
  .card[data-arrives="drawn"] {
    display: flex;
    box-shadow: 0 0 0 100vmax var(--dim);
  }
  .card::before {
    content: "";
    align-self: center;
    flex: none;
    width: var(--grab-width);
    height: var(--grab-height);
    border-radius: var(--grab-height);
    background: var(--grab);
  }
  .glass {
    background: var(--glass-heavy);
  }
  /* Only an iPhone knows this name. There a shadow moves the blur away (tokens.css), and the card scrolls, so none can lie under it. */
  @supports (-webkit-touch-callout: none) {
    .glass {
      box-shadow: none;
    }
  }
  .top {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target);
  }
  .title {
    overflow-wrap: anywhere;
    flex: 1;
    min-width: 0;
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
  }
  .scrolls {
    min-height: 0;
    overflow: auto;
    scroll-padding-block: var(--space-2);
    padding: var(--space-2);
    margin: calc(-1 * var(--space-2));
  }
  .body :global(p:where(:not([data-state="wrong"]))) {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    color: var(--sage);
  }
  .middle {
    align-items: center;
    text-align: center;
  }
  .middle h2 {
    max-width: 100%;
    overflow-wrap: anywhere;
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  .big {
    display: grid;
    place-items: center;
    width: var(--done-mark);
    height: var(--done-mark);
    border-radius: var(--radius-round);
    background: var(--felt-raised);
    color: var(--pay-light);
    animation: rk-pop var(--move-spring) var(--move-spring-ease);
  }
  .big :global(.icon) {
    width: var(--done-icon);
    height: var(--done-icon);
  }
  .actions {
    position: sticky;
    bottom: calc(var(--space-6) * -1);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    padding: var(--space-2) 0 var(--space-6);
    margin-bottom: calc(var(--space-6) * -1);
  }
  /* A name with no spaces in it can be longer than the button that says it. */
  .actions :global(button) {
    overflow-wrap: anywhere;
  }
  /* A solid card's row hides what scrolls under it; a glass card is one glass surface, so its row adds none. */
  .card:not(.glass) .actions {
    background: var(--felt);
  }
  .glass .actions {
    box-shadow: none;
  }
  @media (min-width: 30rem) and (not ((max-width: 37.5rem) and (orientation: portrait))) {
    .card {
      inset: calc(50% + var(--window-top) / 2) auto auto 50%;
      transform: translate(-50%, -50%);
      width: min(var(--card-width-tablet), 100% - var(--space-6));
      max-height: calc(100vh - var(--space-6) - var(--window-top));
      border-radius: var(--radius-card);
      padding: var(--space-6) var(--space-7);
      animation-name: appear;
    }
    .card::before {
      display: none;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    /* One row, as drawn: the globe alone stays on the left (owner, 2026-12-05), and the title takes the rest. */
    .solid .top {
      --target: var(--target-small);
    }
    .solid .top > :global(.lang) {
      min-width: var(--target);
      padding: 0;
      border-radius: var(--radius-round);
    }
    .solid .top > :global(.lang .word) {
      display: none;
    }
    .solid .title {
      text-wrap: balance;
    }
    .card {
      padding: var(--space-3) var(--space-5) var(--space-5);
    }
    .actions {
      bottom: calc(var(--space-5) * -1);
      padding-bottom: var(--space-5);
      margin-bottom: calc(var(--space-5) * -1);
    }
    .title,
    .middle h2 {
      font-size: var(--text-xl);
    }
  }
  /* The narrowest phones, where the longest word of a title still has to fit between the buttons. */
  @media (max-width: 25rem) and (orientation: portrait) {
    .solid .top {
      gap: var(--space-1);
    }
    .solid .title {
      font-size: var(--title-sm);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .card {
      width: min(var(--card-width-sideways), 100% - var(--space-5));
      padding: var(--space-3) var(--space-5) var(--space-4);
      gap: var(--space-2);
    }
    .actions {
      bottom: calc(var(--space-4) * -1);
      padding-bottom: var(--space-4);
      margin-bottom: calc(var(--space-4) * -1);
    }
    .title,
    .middle h2 {
      font-size: var(--title-sm);
    }
    .big {
      width: var(--target);
      height: var(--target);
    }
  }
  /* A wide picture and its row side by side, so the picture keeps its drawn size on a short screen. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .card.beside:not(.typing) {
      grid-template-columns: minmax(0, 1fr) var(--card-beside-actions);
      grid-template-areas: "top top" "body actions";
      column-gap: var(--space-4);
    }
    .card.beside[open]:not(.typing) {
      display: grid;
    }
    .beside .top {
      grid-area: top;
    }
    .beside .body {
      grid-area: body;
      justify-content: center;
    }
    /* What scrolls takes the room under the top row, from its first line. */
    .card.beside:not(.typing):has(.scrolls) {
      grid-template-rows: auto minmax(0, 1fr);
    }
    .beside .scrolls {
      justify-content: start;
    }
    /* Taller than its room, as a long name can make it, it starts under Close. */
    .beside .actions {
      grid-area: actions;
      position: static;
      align-self: safe center;
      margin: 0;
      padding: 0;
    }
    .beside .actions :global(button) {
      padding: var(--space-2) var(--space-3);
    }
  }
  /* The typing shape comes last, so it wins over each layout's place: at every size the card sits in the part of the
     screen the keyboard leaves, with only its field and button (game.html body.typing .rpanel). Dropping the animation
     itself would play it again as the keys go, and a press would miss the moving button. */
  .card.typing {
    top: auto;
    bottom: var(--keyboard-up);
    max-height: calc(100dvh - var(--keyboard-up) - var(--window-top));
    animation-duration: 0s;
  }
  .typing .top {
    display: none;
  }
  .typing .body:has(> :global([data-typing-field])) > :global(:not([data-typing-field])) {
    display: none;
  }
  @media (min-width: 30rem) and (not ((max-width: 37.5rem) and (orientation: portrait))) {
    .card.typing {
      bottom: calc(var(--keyboard-up) + var(--space-2));
      transform: translateX(-50%);
      max-height: calc(100dvh - var(--keyboard-up) - var(--space-3) - var(--window-top));
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .card.near:not(.typing) {
      inset: var(--near-y) auto auto var(--near-x);
      transform: none;
      width: var(--card-width-upright);
      max-height: calc(100vh - var(--near-y) - var(--space-3));
      padding: var(--space-5);
    }
    .card.near::backdrop {
      background: none;
    }
  }
  @keyframes rise {
    from {
      translate: 0 100%;
    }
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  @media (orientation: portrait) {
    :global([data-feed]) .card {
      inset: auto 0 0;
      margin: auto;
      width: min(100%, var(--card-width-tablet));
      transform: none;
      animation-name: rise;
      border-radius: var(--radius-card-phone);
      border-bottom-left-radius: var(--radius-none);
      border-bottom-right-radius: var(--radius-none);
    }
  }
</style>
