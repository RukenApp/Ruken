<!-- The app's frame (spec slice 1, criterion 4; reference: Game Pass, the frame as feed-a-reels.html draws it): the page
     behind everything, the top row with the wordmark and Language, the main menu, and the page itself. With no
     connection the page gives way to the No connection card, as every page's offline state draws it (game.html
     #offline2). The page root carries the whole page's state as `data-state`: loading until the page's script has
     started, then ready, or offline. -->
<script lang="ts">
  import { onMount, setContext, type Snippet } from "svelte";
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import GamepadHelpCard from "../../lib/ui/GamepadHelpCard.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { startPad } from "../../lib/pad/pad-focus.ts";
  import { startConnection, type ConnectionState } from "./connection.ts";
  import { readConsent } from "./consent.ts";
  import { SERVICES } from "./services.ts";
  import { startTelemetry, type ServiceState, type Telemetry } from "./telemetry.ts";

  let { children }: { children: Snippet } = $props();

  const words = getWords();

  // Try again asks the app itself: any answer at all, even a failing one, means the network is back.
  const watch = startConnection((signal) =>
    fetch("/health", { signal, cache: "no-store" }).then(
      () => true,
      () => false,
    ),
  );
  let started = $state(false);
  let now = $state<ConnectionState>("on");
  const pageState = $derived(!started ? "loading" : now === "on" ? "ready" : "offline");
  // A page that is not the feed (Privacy, Cookies) names itself in the top row, with Back, and lights no place in
  // the menu, as the mockups draw it (site.html #privacy).
  const title = $derived(page.data.title as string | undefined);
  const home = $derived(page.route.id === "/");
  // A reading page (Privacy, Cookies) says `menu: false` from its load: it has only the top row and its words, with
  // no menu over them (site.html #privacy, #cookiep).
  const menu = $derived(page.data.menu !== false);
  // The gamepad help card, opened by the pad's middle button or Gamepad help in the top row (owner 2026-12-06 00:28
  // UTC), labels what the pad does on every page; the back triggers move along the menu bar only where there is one.
  const padJobs = $derived(
    (["move", "scroll", "choose", "back", ...(menu ? (["menu-l", "menu-r"] as const) : []), "help"] as const).map((job) => ({
      job,
      label: words.pad.jobs[job],
    })),
  );
  // Where Sentry and PostHog are, written on the page root for the journeys: off until the person's yes.
  const services = $state<Record<"errors" | "analytics", ServiceState>>({ errors: "off", analytics: "off" });
  setContext(SERVICES, (service: "errors" | "analytics", state: ServiceState) => (services[service] = state));

  // Back goes where the person came from, or to the feed when they opened this page first.
  let depth = 0;
  afterNavigate((navigation) => {
    if (navigation.type === "enter") depth = 0;
    else if (navigation.type === "popstate") depth = Math.max(0, depth + navigation.delta);
    else depth++;
  });
  function back(): void {
    if (depth > 0) history.back();
    else void goto(resolve("/"));
  }

  onMount(() => {
    const stopWatching = watch.subscribe((state) => (now = state));
    const lost = () => watch.lost();
    addEventListener("offline", lost);
    if (!navigator.onLine) watch.lost();
    const stopPad = startPad({ canGoBack: () => depth > 0 });
    // Sentry and PostHog start only after the person's yes, read from the record itself (spec slice 1, criteria 9, 10).
    startTelemetry(readConsent(undefined, document.cookie), page.data.telemetry as Telemetry, (service, state) => (services[service] = state));
    started = true;
    return () => {
      stopWatching();
      watch.stop();
      removeEventListener("offline", lost);
      stopPad();
    };
  });
</script>

<div class="page" class:bare={!menu} data-page="" data-state={pageState} data-errors={services.errors} data-analytics={services.analytics}>
  <AppShell look="solid">
    <TopRow {title} onback={title === undefined ? undefined : back} />
    <main class="main">
      {#if now === "on"}
        {@render children()}
      {:else}
        <div class="offline"><NoConnectionCard now={now === "off" ? "off" : now} onretry={() => watch.retry()} /></div>
      {/if}
    </main>
    {#if menu}<MenuBar current={home ? "feed" : undefined} />{/if}
    <GamepadHelpCard jobs={padJobs} />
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
    .page:not(.bare) :global(header.top) { padding-left: calc(2 * var(--space-3) + 4 * var(--target) + 5 * var(--space-1)); }
  }
  /* A computer has the menu as a rail down the left edge, with Ruken's mark atop it: the whole page starts after it,
     and the top row leaves out its own wordmark, so the name shows once. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .page { --menu-clear: var(--space-5); }
    .page:not(.bare) { padding-left: calc(var(--rail-width) + 2 * var(--space-5)); }
    .page.bare :global(header.top) { padding-inline: max(var(--edge), (100% - var(--reading-width)) / 2); }
    .page:not(.bare) :global(.top .wordmark) { visibility: hidden; }
  }
  /* With no menu the page keeps no room for it, and a toast sits at the bottom edge (site.html #cookiep.saved). */
  .page.bare { --menu-clear: var(--space-5); --toast-bottom: var(--space-4); }
  @media (min-width: 37.5625rem) and (max-height: 31.25rem) and (orientation: landscape) {
    .page.bare :global(.toast) { left: var(--edge); transform: none; }
  }
</style>
