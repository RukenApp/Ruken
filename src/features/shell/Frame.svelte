<!-- The app's frame (spec slice 1, criterion 4; reference: Game Pass, the frame as feed-a-reels.html draws it): the page
     behind everything, the top row with the wordmark and Language, the main menu, and the page itself. With no
     connection the page gives way to the No connection card, as every page's offline state draws it (game.html
     #offline2). The page root carries the whole page's state as `data-state`: loading until the page's script has
     started, then ready, or offline. -->
<script lang="ts">
  import { onMount, type Snippet } from "svelte";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import { startPad } from "../../lib/pad/pad-focus.ts";
  import { startConnection, type ConnectionState } from "./connection.ts";

  let { children }: { children: Snippet } = $props();

  // Try again asks the app itself: any answer at all, even a failing one, means the network is back.
  const watch = startConnection(() =>
    fetch("/health", { cache: "no-store" }).then(
      () => true,
      () => false,
    ),
  );
  let started = $state(false);
  let now = $state<ConnectionState>("on");
  const pageState = $derived(!started ? "loading" : now === "on" ? "ready" : "offline");

  onMount(() => {
    const stopWatching = watch.subscribe((state) => (now = state));
    const lost = () => watch.lost();
    addEventListener("offline", lost);
    if (!navigator.onLine) watch.lost();
    const stopPad = startPad({ canGoBack: () => history.length > 1 });
    started = true;
    return () => {
      stopWatching();
      removeEventListener("offline", lost);
      stopPad();
    };
  });
</script>

<div class="page" data-page="" data-state={pageState}>
  <AppShell look="solid">
    <TopRow />
    <main class="main">
      {#if now === "on"}
        {@render children()}
      {:else}
        <div class="offline"><NoConnectionCard now={now === "off" ? "off" : now} onretry={() => watch.retry()} /></div>
      {/if}
    </main>
    <MenuBar current="feed" />
  </AppShell>
</div>

<style>
  /* The menu sits at the bottom when upright, so the page keeps clear of it. */
  .page { --menu-clear: calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap)); }
  .main { padding: 0 var(--edge) var(--menu-clear); }
  /* With no connection the frame fills the screen exactly: the top row takes what it needs and the card centres in the
     rest, scrolling inside itself if it ever needs more, so the page never runs past the screen. */
  .page[data-state="offline"] :global(.shell > .front) { display: flex; flex-direction: column; height: 100vh; height: 100dvh; }
  .page[data-state="offline"] .main { display: flex; flex-direction: column; flex: 1 1 0; min-height: 0; }
  .offline { display: grid; place-items: center; flex: 1 1 0; min-height: 0; }
  .offline > :global(*) { max-height: 100%; overflow-y: auto; }
  /* A sideways phone has the menu at the top left, where the top row starts: the top row starts after it. */
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .page { --menu-clear: var(--space-3); }
    .page :global(.top) { padding-left: calc(2 * var(--space-3) + 4 * var(--target) + 5 * var(--space-1)); }
  }
  /* A computer has the menu as a rail down the left edge, with Ruken's mark atop it: the whole page starts after it,
     and the top row leaves out its own wordmark, so the name shows once. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .page { --menu-clear: var(--space-5); padding-left: calc(var(--rail-width) + 2 * var(--space-5)); }
    .page :global(.top .wordmark) { visibility: hidden; }
  }
</style>
