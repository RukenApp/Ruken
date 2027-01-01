<!-- A page that takes its time says so: a line runs along the top of the screen from half a second after the press until the
     page is there. Kit asks the server which page an address is before it says that it goes anywhere, so a press on a link counts
     from the press. When that ask gets lost nothing would happen at all, so a line says it, with Try again. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { navigating } from "$app/state";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { linkPressed, lostAddress, staysOn } from "./on-the-way.ts";

  const words = getWords();

  let pressed = $state<string>();
  let lost = $state<{ again: (() => void) | undefined }>();
  let slow = $state(false);
  const going = $derived(pressed !== undefined || !!navigating.to);

  $effect(() => {
    if (!going) return;
    const timer = setTimeout(() => (slow = true), 500);
    return () => {
      clearTimeout(timer);
      slow = false;
    };
  });
  // From here Kit says it itself. A press that turned out to lead nowhere says nothing for long.
  $effect(() => {
    if (pressed === undefined) return;
    if (navigating.to && !staysOn(navigating)) return void (pressed = undefined);
    const timer = setTimeout(() => (pressed = undefined), 15_000);
    return () => clearTimeout(timer);
  });
  afterNavigate(navigation => {
    if (navigation.shallow && staysOn(navigation)) return;
    pressed = lost = undefined;
  });
  onMount(() => {
    const press = (event: MouseEvent) => {
      const address = linkPressed(event, location.href);
      if (address) pressed = address;
    };
    const unheard = ({ reason }: PromiseRejectionEvent) => {
      const address = lostAddress(reason, pressed);
      if (address !== null) miss(address);
    };
    // The page's own presses have been heard by then, and Kit's has not: a link that opens a card instead is no page.
    document.body.addEventListener("click", press);
    addEventListener("unhandledrejection", unheard);
    return () => {
      document.body.removeEventListener("click", press);
      removeEventListener("unhandledrejection", unheard);
    };
  });
  export function ask(path?: string) {
    pressed = path;
    lost = undefined;
  }
  /** `again` is for a screen that asks for its pages in a way of its own. */
  export function miss(path: string | undefined, again = path === undefined ? undefined : () => open(path)) {
    lost = { again };
    pressed = undefined;
  }
  function retry() {
    // Read before the line goes, because the way back goes with it.
    const again = lost?.again;
    lost = undefined;
    again?.();
  }
  function open(address: string) {
    ask(address);
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- the address was asked for as it is
    void goto(address);
  }
</script>

{#if slow}<span class="way" role="progressbar" aria-label={words.common.loading}></span>{/if}
{#if lost}
  <Toast
    kind={lost.again ? "failed" : "note"}
    message={words.list.didntLoad}
    onretry={retry}
    ongone={() => (lost = undefined)}
  />
{/if}

<style>
  .way {
    position: fixed;
    z-index: var(--layer-toast);
    inset: 0 0 auto;
    height: var(--space-1);
    overflow: hidden;
    pointer-events: none;
  }
  /* Without motion it is a still line across the whole screen. */
  .way::before {
    content: "";
    display: block;
    height: 100%;
    background: var(--pay-light);
    transform-origin: left;
    animation: way var(--move-wait) var(--move-ease) infinite;
  }
  @keyframes way {
    from {
      transform: translateX(-100%) scaleX(0.4);
    }
    to {
      transform: translateX(100%) scaleX(0.6);
    }
  }
</style>
