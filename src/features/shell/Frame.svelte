<!-- The app's frame (spec slice 1, criterion 4; reference: Game Pass, the frame as feed-a-reels.html draws it): the page
     behind everything, the top row with the wordmark and Language, the main menu, and the page itself. With no
     connection the page gives way to the No connection card, as every page's offline state draws it (game.html
     #offline2). The page root carries the whole page's state as `data-state`: loading until the page's script has
     started, then ready, or offline. -->
<script lang="ts">
  import { onMount, setContext, tick, type Snippet } from "svelte";
  import { safeFromPath } from "./back.ts";
  import { afterNavigate, beforeNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import { page } from "$app/state";
  import SignInAskCard, { signInAhead } from "../../lib/ui/SignInAskCard.svelte";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import GamepadHelpCard from "../../lib/ui/GamepadHelpCard.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
  import { menuFirst } from "../../lib/ui/menu-first.svelte.ts";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { watchInputWay } from "../../lib/pad/input-way.ts";
  import { startPad } from "../../lib/pad/pad-focus.ts";
  import { FRAME, startConnection, type ConnectionState, type FrameContext } from "./connection.ts";
  import OnTheWay from "./OnTheWay.svelte";
  import OpeningScreen from "./OpeningScreen.svelte";
  import LanguagePicker from "./LanguagePicker.svelte";
  import { noticeAway } from "./notice-away.ts";
  import { readConsent, type Choices } from "./consent.ts";
  import { SERVICES } from "./services.ts";
  import { hideVisits } from "./analytics-storage.ts";
  import { isOwnLink } from "./own-link.ts";
  import { capture, startTelemetry, type ServiceState, type Telemetry } from "./telemetry.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { movePages } from "./page-moves.ts";

  let {
    children,
    account,
    signingIn = false,
  }: { children: Snippet; account?: Snippet; signingIn?: boolean } = $props();

  const words = getWords();
  const atFirst = menuFirst();

  // Try again asks the app itself: any answer at all, even a failing one, means the network is back.
  const watch = startConnection(signal =>
    fetch("/health", { signal, cache: "no-store" }).then(
      () => true,
      () => false,
    ),
  );
  let ask = $state(false);
  let opener: HTMLElement | undefined;
  function closeAsk() {
    ask = false;
    const { pad, way } = document.documentElement.dataset;
    if (pad === "on" || way !== "pointer") giveFocus(opener, { preventScroll: true });
    else {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      opener?.blur();
    }
    opener = undefined;
  }

  let started = $state(false);
  let language = $state(false);
  let needsConsent = $state(false);
  // Not over a sign-in sheet: it asks once that is done.
  const notice = $derived(started && needsConsent && !signingIn && !noticeAway(page.route.id ?? "/"));
  let now = $state<ConnectionState>("on");
  const pageState = $derived(!started ? "loading" : now === "on" ? "ready" : "offline");
  // A page that is not the feed names itself in the top row, with Back.
  const title = $derived(page.data.title as string | undefined);
  // Missing games render their own game-page navigation, too.
  const noGame = $derived(page.status === 404 && /^\/(g\/|play\/\[slug\]$)/.test(page.route.id ?? ""));
  const fullBleed = $derived(noGame || (page.status === 200 && page.data.fullBleed === true));
  let way = $state<OnTheWay>();
  setContext<FrameContext>(FRAME, {
    get now() {
      return now;
    },
    back,
    retry: () => watch.retry(),
    language: () => (language = true),
    get menu() {
      return fullBleed && besideOnly && atFirst.beside ? bar : undefined;
    },
    onTheWay: path => way?.ask(path),
    lost: (path, again) => way?.miss(path, again),
    // The clip behind a sign-in sheet isn't one that somebody watches.
    capture: (event, id) => {
      if (event !== "clip viewed" || !signingIn) capture(event, id);
    },
  });
  // A page's load can leave out either row. The public pages leave out both and draw a frame of their own.
  // `own` is a row the page draws itself, which goes with the page when there is no connection.
  const topRow = $derived(page.data.topRow !== false && (now !== "on" || page.data.topRow !== "own"));
  const menu = $derived(page.data.menu !== false);
  // "computer": only where the menu stands down the left edge. On a phone or tablet the page keeps the whole screen (Search,
  // a game's page, the Studio's rooms).
  const besideOnly = $derived(noGame || page.data.menu === "computer");
  let room = $state(0);
  const publicPage = $derived(page.data.sideMenu === true);
  const current = $derived(
    /^\/inbox(\/|$)/.test(page.url.pathname)
      ? "inbox"
      : page.data.you || /^\/(me|settings)(\/|$)/.test(page.url.pathname)
        ? "you"
        : /^\/(studio|make)(\/|$)/.test(page.url.pathname)
          ? "studio"
          : /^\/search(\/|$)/.test(page.url.pathname)
            ? "search"
            : undefined,
  );
  // The gamepad help card, opened by the pad's middle button or Gamepad help in the top row (owner 2026-12-06 00:28
  // UTC), labels what the pad does on every page; the back triggers move along the menu bar only where there is one, or where the page
  // draws a menu of its own (`sideMenu`: the public pages).
  const padJobs = $derived(
    (
      [
        "move",
        "scroll",
        "choose",
        "back",
        ...(fullBleed ? (["tabs"] as const) : []),
        ...((menu && (!besideOnly || fullBleed || atFirst.beside)) || publicPage
          ? (["menu-l", "menu-r"] as const)
          : []),
        "help",
      ] as const
    ).map(job => ({
      job,
      label: words.pad.jobs[job],
    })),
  );
  // Where Sentry and PostHog are, written on the page root for the journeys: off until the person's yes.
  const services = $state<Record<"errors" | "analytics", ServiceState>>({ errors: "off", analytics: "off" });
  setContext(SERVICES, (service: "errors" | "analytics", state: ServiceState) => (services[service] = state));

  movePages();

  // Back goes where the person came from, or to the feed when they opened this page first.
  let depth = 0;
  let previous: number | undefined;
  function currentConsent() {
    try {
      return readConsent(undefined, document.cookie);
    } catch {
      return readConsent(null);
    }
  }
  // Answered on this visit. A browser that keeps no cookies can't say so, and isn't asked again until it opens Ruken anew.
  let answered = false;
  beforeNavigate(({ to }) => {
    if (to && isOwnLink(to.url.pathname)) hideVisits();
  });
  afterNavigate(navigation => {
    needsConsent = !answered && !currentConsent().answered;
    // Kit keeps the index unchanged when a search replaces its history entry.
    const index = history.state?.["sveltekit:metadata"]?.historyIndex;
    if (navigation.type === "enter") depth = 0;
    else if (navigation.type === "popstate") depth = Math.max(0, depth + navigation.delta);
    else if (index === undefined || index !== previous) depth++;
    previous = index;
  });
  /** Says first which page is asked for: Safari doesn't when one gets lost, and then Try again has nowhere to go. */
  function go(path: string) {
    way?.ask(path);
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- every caller resolves its path
    return goto(path);
  }
  function back(): void {
    if (depth > 0) history.back();
    else {
      const from = safeFromPath(page.url.searchParams.get("from"));
      const backTo = safeFromPath(page.data.backTo as string | undefined);
      void go(resolve((from ?? backTo ?? "/feed") as PathnameWithSearchOrHash));
    }
  }

  const eventsOf = $derived(page.data.eventsOf as string | null | undefined);
  /** The feed loads this file first, so what deletes events comes only for someone whose events Ruken keeps. */
  function forget(what: "forgetEvents" | "forgetOwed") {
    const whose = eventsOf;
    if (whose)
      void import("./forget-events.ts")
        .then(async file => {
          await file[what](whose);
        })
        .catch(() => {});
  }
  // What an earlier visit couldn't delete is asked for again, once for each account that opens a page here.
  $effect(() => forget("forgetOwed"));

  async function saved(choices: Choices) {
    needsConsent = false;
    answered = true;
    // They may have said yes in another browser. When it fails, the next visit asks again.
    if (!choices.analytics) forget("forgetEvents");
    startTelemetry(choices, page.data.telemetry as Telemetry, (service, state) => (services[service] = state));
    // WebKit can leave focus on the pressed button until the card leaves the DOM.
    await tick();
    if (document.activeElement === document.body) {
      giveFocus(
        document.querySelector<HTMLElement>(
          ".content :is([role=tab][aria-selected=true], main [data-pad-first], main button:enabled, main input)",
        ),
        { preventScroll: true },
      );
    }
  }

  // Release the server-rendered page before its children run their own focus handlers.
  $effect.pre(() => {
    const content = document.querySelector<HTMLElement>("[data-page] .content");
    if (content) content.inert = false;
  });

  // Signed out, a press on the feed, a game or You asks to sign in.
  $effect(() => {
    if (menu && page.data.signedIn !== true) return signInAhead();
  });

  onMount(() => {
    if (isOwnLink(location.pathname)) hideVisits();
    const stopWatching = watch.subscribe(state => (now = state));
    const lost = () => watch.lost();
    addEventListener("offline", lost);
    if (!navigator.onLine) watch.lost();
    watchInputWay();
    const stopPad = startPad({ canGoBack: () => depth > 0 });
    // Sentry and PostHog start only after the person's yes, read from the record itself (spec slice 1, criteria 9, 10).
    const consent = currentConsent();
    if (consent.day !== null)
      startTelemetry(consent, page.data.telemetry as Telemetry, (service, state) => (services[service] = state));
    needsConsent = !consent.answered;
    started = true;
    return () => {
      stopWatching();
      watch.stop();
      removeEventListener("offline", lost);
      stopPad();
    };
  });
</script>

<div
  class="page"
  class:bare={!menu}
  class:beside={besideOnly && !fullBleed}
  class:inside={besideOnly && fullBleed}
  class:headless={!topRow}
  class:bleed={fullBleed}
  style:--notice-room={notice && (publicPage || !fullBleed) ? `${room}px` : undefined}
  data-page=""
  data-state={pageState}
  data-consent-notice={notice ? "open" : "closed"}
  data-errors={services.errors}
  data-analytics={services.analytics}
>
  <!-- A public page is there to read before its script comes, and its links work without it. -->
  {#if !started && !publicPage}<OpeningScreen beta={page.data.beta?.label} />{/if}
  {#if notice}
    <!-- Its code comes for whoever still has to answer. When it doesn't come, nothing was said yes to, and the next page asks. -->
    {#await import("./ConsentDialog.svelte") then dialog}
      <!-- The address, not the route's id: the id is longer, and the feed loads this file first. -->
      <dialog.default
        at={publicPage ? "corner" : fullBleed ? "top" : "menu"}
        bind:room
        errors={currentConsent().errors}
        onsaved={saved}
        onwhole={() => goto(resolve("cookies"))}
      />
    {:catch}{/await}
  {/if}
  <noscript><p class="noscript">{words.pageBroke.script}</p></noscript>
  <div class="content" inert={started && signingIn}>
    {#if fullBleed}{@render children()}{:else}
      <AppShell look="solid">
        {#if menu && atFirst.now}{@render bar()}{/if}
        {#if topRow}<TopRow
            {title}
            onlanguage={() => (language = true)}
            onback={title === undefined ? undefined : back}
          />{/if}
        <main class="main" class:inbox={page.route.id === "/inbox" && now === "on"}>
          {#if now === "on"}
            {@render children()}
          {:else}
            <div class="offline">
              <NoConnectionCard now={now === "off" ? "off" : now} onretry={() => watch.retry()} />
            </div>
          {/if}
        </main>
        {#if menu && !atFirst.now}{@render bar()}{/if}
      </AppShell>
    {/if}
    {#if ask}<SignInAskCard
        bind:open={ask}
        onclose={closeAsk}
        onsignin={() => location.assign("/sign-in?next=/me")}
        onmake={() => location.assign("/sign-up?next=/me")}
      />{/if}
    <GamepadHelpCard jobs={padJobs} />
  </div>
  <OnTheWay bind:this={way} />
  <LanguagePicker bind:open={language} />
  {#if started && account}{@render account()}{/if}
</div>
{#snippet bar()}
  <MenuBar
    {current}
    inboxNew={page.data.inboxNew ?? 0}
    using={page.data.using}
    onsearch={() => go(resolve("/search"))}
    onpick={(place, button) => {
      if (place === "studio") return go(resolve("/studio"));
      else if (place === "inbox") return go(resolve("/inbox"));
      else if (place !== "you") return go(resolve("/feed"));
      else if (page.data.signedIn) return go(resolve("/me"));
      else {
        opener = button;
        ask = true;
      }
    }}
  />
{/snippet}

<style>
  .noscript {
    margin: 0;
    padding: var(--space-3) var(--space-4);
    background: var(--felt-deep);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-align: center;
  }
  .content {
    display: contents;
  }
  /* The menu sits at the bottom when upright, so the page keeps clear of it. */
  .page {
    --menu-clear: calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap));
  }
  .main {
    padding: 0 var(--edge) calc(var(--menu-clear) + var(--notice-room));
  }
  .main.inbox {
    height: calc(100dvh - var(--menu-clear));
    padding-bottom: 0;
    overflow: auto;
  }
  /* With no connection the frame fills the screen exactly: the top row takes what it needs and the card centres in the
     rest, scrolling inside itself if it ever needs more, so the page never runs past the screen. */
  .page:not(.bleed)[data-state="offline"] :global(.shell > .front) {
    display: flex;
    flex-direction: column;
    height: 100vh;
    height: 100dvh;
  }
  .page:not(.bleed)[data-state="offline"] .main {
    display: flex;
    flex-direction: column;
    flex: 1 1 0;
    min-height: 0;
  }
  .offline {
    display: grid;
    place-items: center;
    flex: 1 1 0;
    min-height: 0;
  }
  .offline > :global(*) {
    max-height: 100%;
    overflow-y: auto;
  }
  /* A landscape phone has the menu at the top left, where the top row starts: the top row starts after it. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .page {
      --menu-clear: var(--space-3);
    }
    .page:not(.bare, .beside, .bleed) :global(header.top[data-state]) {
      padding-left: calc(2 * var(--space-3) + var(--feed-menu));
    }
  }
  /* A computer has the menu as a rail down the left edge, with Ruken's mark atop it: the whole page starts after it,
     and the top row leaves out its own wordmark, so the name shows once. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .page {
      --menu-clear: var(--space-5);
    }
    .page:not(.bare, .bleed) {
      padding-left: var(--rail-clear);
    }
    .page:not(.bare, .bleed) :global(header.top[data-state]) {
      padding-left: var(--edge);
    }
    .page.bare :global(header.top[data-state]) {
      padding-inline: max(var(--edge), (100% - var(--top-width, var(--reading-width))) / 2);
    }
    /* A page that draws itself takes that room inside its own background, and puts the menu there (PageMenu.svelte). */
    .page.inside {
      --menu-beside: var(--rail-clear);
    }
    .page:is(:not(.bare, .bleed), .inside) :global(.top .wordmark) {
      visibility: hidden;
    }
  }
  /* With no menu the page keeps no room for it, and a toast sits at the bottom edge (site.html #cookiep.saved). */
  .page:is(.bare, .beside).headless .main {
    padding: 0;
  }
  .page:is(.bare, .beside) {
    --menu-clear: var(--space-5);
    --toast-bottom: var(--space-4);
  }
  @media (min-width: 37.5625rem) and (max-height: 31.25rem) and (orientation: landscape) {
    .page:is(.bare, .beside) :global(.toast) {
      left: var(--edge);
      transform: none;
    }
  }
  /* The menu's own query for a computer (MenuBar.svelte), the other way round. */
  @media not ((min-width: 68.75rem) and (min-height: 37.5rem)) {
    .page.beside :global(nav.menu) {
      display: none;
    }
  }
</style>
