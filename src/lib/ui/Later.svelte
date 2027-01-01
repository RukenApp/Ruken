<!-- A card whose code comes with the press that opens it, so a page's first load leaves it out. A press made before the code
     is here still opens the card; `early` brings the code before any press. If it doesn't come for a press, `instead` runs;
     without one, a line says so and offers Try again. -->
<script lang="ts">
  import { untrack, type Component } from "svelte";
  import "./pressed.ts";
  import Toast from "./Toast.svelte";
  import { getWords } from "./words.ts";
  import { tryAgain } from "./try-again.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    early = false,
    load,
    instead,
    onclose,
    ...rest
  }: {
    open?: boolean;
    early?: boolean;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- The card's own file checks what it is given.
    load: () => Promise<{ default: Component<any, any, any> }>;
    instead?: () => void;
    onclose?: () => void;
    [name: string]: unknown;
  } = $props();

  let Shown = $state.raw<Awaited<ReturnType<typeof load>>["default"]>();
  let failed = $state(false);
  let here = true;
  $effect(() => () => (here = false));

  function shut() {
    failed = open = false;
    onclose?.();
  }
  let coming: Promise<void> | undefined;
  function bring() {
    failed = false;
    coming ??= load()
      .then(card => void (Shown = card.default), missed)
      .finally(() => (coming = undefined));
  }
  let asked: Element | null = null;
  /** Try again goes away with its line, so the focus returns to the press that asked, where the card finds it to give it back. */
  function again() {
    if (!here || !open) return;
    if (asked instanceof HTMLElement) giveFocus(asked, { preventScroll: true });
    bring();
  }
  function missed() {
    if (!here || !open) return;
    if (!instead) return void (failed = true);
    shut();
    instead();
  }
  $effect(() => {
    if (open) asked = document.activeElement;
  });
  $effect(() => {
    if ((open || early) && !Shown) untrack(bring);
  });
</script>

{#if Shown}<Shown bind:open {onclose} {...rest} />
{:else if open && failed}<Toast
    kind="failed"
    place="top"
    message={words.list.didntLoad}
    onretry={() => tryAgain(again)}
    ongone={shut}
  />{/if}
