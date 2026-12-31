<!-- Xbox Game Pass full-window game. Only this frame can speak for the game. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { gameBridge, type GameCommand } from "./bridge.ts";
  import { GAME_FRAME_ALLOW, GAME_FRAME_SANDBOX } from "./frame.ts";
  import { timedFetch, WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    frameUrl,
    title,
    paused,
    onready,
    onearn,
    onsay,
    onbuy,
    onloaded,
    onfailed,
  }: {
    frameUrl: string;
    title: string;
    paused: boolean;
    onready: (sound?: boolean) => void;
    onearn?: (code: string) => void;
    onsay?: (code: string, stat?: number) => void;
    onbuy?: (code: string) => void;
    onloaded: () => void;
    onfailed: () => void;
  } = $props();
  let frame = $state<HTMLIFrameElement>();
  let mounted = $state(false);
  let ready = false;
  let loaded = false;
  const abort = new AbortController();

  const bridge = $derived(frame?.contentWindow ? gameBridge(frameUrl, frame.contentWindow) : undefined);
  export function send(command: GameCommand) {
    bridge?.send(command);
  }
  export function takeFocus() {
    giveFocus(frame);
  }
  export function attending() {
    const box = frame?.getBoundingClientRect();
    return {
      frameFocused: document.activeElement === frame && document.hasFocus(),
      frameOnScreen: !!box && box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth,
    };
  }
  function message(event: MessageEvent) {
    const said = bridge?.read(event);
    if (said?.type === "ruken:achievement") onearn?.(said.code);
    if (said?.type === "ruken:event") onsay?.(said.code);
    if (said?.type === "ruken:stat") onsay?.(said.code, said.value);
    if (said?.type === "ruken:buy") onbuy?.(said.code);
    if (said?.type !== "ruken:ready") return;
    ready = true;
    onready(said.sound);
  }
  async function load() {
    if (loaded) return;
    // Browsers also fire load for error pages. Without a kit handshake check the entry on the gate.
    if (!ready) {
      const response = await timedFetch(frameUrl, {
        method: "HEAD",
        cache: "no-store",
        credentials: "omit",
        signal: abort.signal,
      }).catch(() => null);
      if (abort.signal.aborted) return;
      if (!ready && !response?.ok) return onfailed();
    }
    loaded = true;
    onloaded();
  }
  onMount(() => {
    if (new URL(frameUrl).origin === location.origin) {
      onfailed();
      return;
    }
    mounted = true;
    const timer = setTimeout(() => {
      if (!loaded) onfailed();
    }, WAIT_BUDGET_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  });
</script>

<svelte:window onmessage={message} />
{#if mounted}
  <iframe
    bind:this={frame}
    {title}
    src={frameUrl}
    sandbox={GAME_FRAME_SANDBOX}
    allow={GAME_FRAME_ALLOW}
    referrerpolicy="strict-origin"
    inert={paused}
    onload={load}
    onerror={onfailed}
  ></iframe>
{/if}

<style>
  /* Under the clock and never behind it: a game doesn't know to keep its own buttons clear. */
  iframe {
    position: absolute;
    inset: var(--window-top) 0 0;
    width: 100%;
    height: calc(100% - var(--window-top));
    border: 0;
  }
</style>
