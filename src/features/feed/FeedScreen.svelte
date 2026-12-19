<!-- Instagram Reels feed, with the Game Pass menu. -->
<script lang="ts">
  import { feedEvents } from "./feed-events.ts";
  import { getContext, onDestroy, tick, untrack } from "svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import { loader } from "../../lib/machines/loader.ts";
  import { command } from "../../lib/machines/command.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import ShareCard from "../../lib/ui/ShareCard.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import FeedEnd from "./FeedEnd.svelte";
  import FeedOverlay from "./FeedOverlay.svelte";
  import FeedPager from "./FeedPager.svelte";
  import SoundCue from "./SoundCue.svelte";
  import { sound } from "./sound.ts";
  import { append, emptyList, type FirstPage } from "./item-list.ts";
  import { destination, rememberPress, shareVia, takePress } from "./share.ts";
  import { TABS, stepOfWheel, stepOfSwipe, tabFrom, onBrowserEdge, WHEEL_STILL, type TabKey } from "./tabs.ts";
  import type { FeedClip, FeedPage } from "./service.ts";

  let { data, tab, covered = false }: { data: FirstPage; tab: TabKey; covered?: boolean } = $props();
  const words = getWords(),
    w = words.feed;
  const frame = getContext<FrameContext>(FRAME);
  const tabs = TABS.map(({ key }) => ({ value: key, label: w.tabs[key] }));
  const first = untrack(() => data.first);
  let list = $state.raw(first ? append(emptyList<FeedClip>(), first) : emptyList<FeedClip>());
  let machine = $state.raw(loader.create(first ? "ready" : "loading"));
  let index = $state(0),
    failed = $state(false),
    share = $state(false),
    ask = $state(false);
  // Kit snapshots restore even an occurrence reached after many shuffled rounds.
  export function capture() {
    if (!list.items.length) return undefined;
    return { index: Math.min(Math.max(0, index), list.items.length - 1), items: list.items, next: list.next, end: list.end };
  }
  export function restore(saved?: ReturnType<typeof capture>) {
    if (!saved?.items.length) return;
    list = { ...append(emptyList<FeedClip>(), { clips: saved.items, next: saved.next }), end: saved.end };
    machine = loader.create("ready");
    index = Math.min(Math.max(0, saved.index), saved.items.length - 1);
    void tick().then(() => pager?.restore(index));
  }
  let pager: FeedPager | undefined = $state();
  const item = $derived(tab === "fresh" ? list.items[index] : undefined);
  const offline = $derived(frame.now !== "on");
  const link = $derived(page.url.origin + "/g/" + item?.slug);
  const feedState = $derived(
    offline ? "offline"
      : tab !== "fresh" || (item && ($machine === "end" || $machine === "loadingMore" || $machine === "moreFailed"))
        ? "ready"
        : $machine,
  );
  const events = feedEvents(frame.capture);
  const guard = command.create();
  let opener: HTMLElement | null = null;
  let lastButton: HTMLElement | null = null;
  function showFocus() {
    const { pad, way } = document.documentElement.dataset;
    return pad === "on" || way !== "pointer";
  }
  function rememberOpener(event: MouseEvent) {
    // Safari leaves mouse-pressed buttons unfocused. Remember their actual target.
    if (!covered && event.target instanceof Element && !event.target.closest("dialog")) {
      lastButton = event.target.closest("button");
      if (event.detail && document.activeElement instanceof HTMLElement && document.activeElement.matches(":focus-visible"))
        document.activeElement.blur();
    }
  }

  function playing(id: string) {
    sound.playing();
    events.playing(id);
  }
  function toggle() {
    const video = document.querySelector<HTMLVideoElement>("[data-current=true] video");
    if (video) sound.tap(video);
  }
  function openGame() {
    if (item) void goto(resolve("/g/[slug]", { slug: item.slug }), { state: { fromClip: true } });
  }
  function press(kind: string) {
    if (kind === "studio") return void goto(resolve("/studio"));
    if (kind === "you" && page.data.signedIn) {
      location.assign("/settings");
      return;
    }
    if (kind === "game") return openGame();
    if (!share)
      opener = document.activeElement instanceof HTMLElement && document.activeElement.closest("button")
        ? document.activeElement : lastButton;
    if (kind === "share") {
      share = true;
      return;
    }
    share = false;
    if (kind === "play" && item) {
      events.play(item.id);
      if (page.data.signedIn) {
        const box = document.querySelector("[data-current=true] video")?.getBoundingClientRect();
        const playFrom = box && { left: box.left, top: box.top, width: box.width, height: box.height };
        void goto(resolve("/play/[slug]", { slug: item.slug }), { state: { playFrom } });
        return;
      }
    }
    rememberPress(item?.slug ?? "", kind, page.url.pathname + page.url.search);
    if (guard.can("signedOut")) ask = guard.send("signedOut") === "askSignIn";
  }
  function close() {
    if (guard.can("close")) guard.send("close");
    takePress();
    ask = share = false;
    if (showFocus()) opener?.focus({ preventScroll: true });
    else {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      opener?.blur();
    }
  }
  function way(key: string) {
    if (item) shareVia(key, w.message(item.name), link);
  }
  function account(path: "/sign-in" | "/sign-up") {
    const next = destination(page.url.pathname + page.url.search);
    close();
    void goto(resolve(`${path}?next=${encodeURIComponent(next)}`), { shallow: true, reset: false, state: { account: true } });
  }
  const signin = () => account("/sign-in");
  const make = () => account("/sign-up");
  function choose(value: string) {
    const next = TABS.find((t) => t.key === value);
    if (next && (next.key !== tab || page.url.pathname !== next.href)) {
      if (item) sound.leave();
      void goto(resolve(next.href), { reset: false });
    }
  }
  function step(by: 1 | -1 | null) {
    const next = by && tabFrom(tab, by);
    if (next) choose(next.key);
  }
  let wheel = WHEEL_STILL;
  let touch: Touch | undefined;
  function swipe(event: WheelEvent) {
    if (covered || document.querySelector("dialog[open]") || event.ctrlKey) return;
    if (event.deltaY && document.activeElement instanceof HTMLElement && document.activeElement.matches(":focus-visible"))
      document.activeElement.blur();
    const result = stepOfWheel(wheel, event.deltaX, event.deltaY, event.timeStamp);
    wheel = result.swipe;
    step(result.step);
  }
  function key(event: KeyboardEvent) {
    if (covered || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]"))
      return;
    const key = event.key.toLowerCase();
    const focus = document.activeElement;
    if (focus?.closest("[role=tablist]") && event.isTrusted && key.startsWith("arrow")) return;
    if (key === "arrowright" || key === "arrowleft") {
      if (!event.isTrusted) return;
      const buttons = [...document.querySelectorAll<HTMLElement>("main button,header button,nav button")].filter(
        (b) => b.offsetWidth && !b.closest("[inert], [role=tablist]"),
      );
      const from = buttons.indexOf(focus as HTMLElement);
      const target =
        from < 0
          ? document.querySelector<HTMLElement>("main [data-pad-first]")
          : buttons[(from + (key === "arrowright" ? 1 : -1) + buttons.length) % buttons.length];
      target?.focus({ preventScroll: true });
    } else if (tab !== "fresh") return;
    else if (key === "arrowdown" || key === "pagedown" || (key === " " && !focus?.closest("button"))) move(1);
    else if (key === "arrowup" || key === "pageup") move(-1);
    else if (key === "m") {
      if (!event.repeat) toggle();
    } else if (item && key === "r") {
      if (!event.repeat) press("repost");
    } else if (item && key === "i") {
      if (!event.repeat) openGame();
    } else if (item && key === "enter" && !focus?.closest("button")) {
      document.querySelector<HTMLElement>(".info .play")?.focus();
      press("play");
    } else return;
    event.preventDefault();
  }
  function move(by: number) {
    if (!document.activeElement?.closest(".info,.rail")) {
      const { pad, way } = document.documentElement.dataset;
      document.querySelector<HTMLElement>(".info .play")?.focus({
        preventScroll: true, focusVisible: pad === "on" || way === "keys",
      });
    }
    pager?.move(by);
  }
  let request: AbortController | undefined;
  async function load(task: (signal: AbortSignal) => Promise<FeedPage | null | undefined>) {
    request?.abort();
    const mine = (request = new AbortController());
    // Reserve the rest of the shared budget for rendering the retry state.
    const timer = setTimeout(() => mine.abort(), WAIT_BUDGET_MS * 0.9);
    try {
      const result = await Promise.race([
        task(mine.signal),
        new Promise<null>((resolve) => (mine.signal.onabort = () => resolve(null))),
      ]);
      if (request !== mine) return;
      if (!result) throw new Error();
      list = append(list, result);
      machine.send("loaded");
    } catch {
      if (request === mine) machine.send("failed");
    } finally {
      clearTimeout(timer);
      if (request === mine) request = undefined;
    }
  }
  function more() {
    machine.send(machine.state === "moreFailed" ? "retry" : "more");
    void load(async (signal) => {
      const response = await fetch("/api/feed?after=" + encodeURIComponent(list.next ?? ""), { signal });
      return response.ok ? response.json() : null;
    });
  }
  async function refresh() {
    await invalidateAll();
    return data.first;
  }
  function again() {
    index = 0;
    list = emptyList<FeedClip>();
    machine = loader.create();
    void load(refresh);
  }
  $effect(() => {
    if (covered || tab !== "fresh" || offline) return;
    if ($machine === "loading" && !request)
      void load(data.first === undefined ? refresh : () => Promise.resolve(data.first));
    if ($machine !== "ready") return;
    const count = list.items.length;
    if (list.end) {
      if (index === count) machine.send("end");
    } else if (count > 0 && ((index > 0 && index >= count - 2) || index === count)) more();
  });
  $effect(() => {
    if (!item && tab === "fresh" && showFocus() && ($machine === "end" || offline || $machine === "moreFailed" || $machine === "failed")) {
      void tick().then(() => document.querySelector<HTMLElement>(".last button")?.focus({ preventScroll: true }));
    }
  });
  // Capture modality before the outgoing button becomes inert or unmounts.
  function restorePlay() {
    const visible = document.activeElement?.matches(":focus-visible") || document.documentElement.dataset.pad === "on";
    void tick().then(() => document.querySelector<HTMLElement>(".info .play")?.focus({
      preventScroll: true, focusVisible: visible,
    }));
  }
  function changeIndex(next: number) {
    if (!item && list.items[next] && document.activeElement?.closest(".last")) restorePlay();
    index = next;
  }
  function changeFailure(bad: boolean) {
    if (bad && document.activeElement?.closest(".rail")) restorePlay();
    failed = bad;
  }
  onDestroy(() => {
    request?.abort();
    request = undefined;
    if (typeof window !== "undefined" && item) sound.leave();
  });
</script>

<svelte:window
  onclickcapture={rememberOpener}
  onkeydown={key}
  onwheel={swipe}
  ontouchstart={(e) => {
    touch = !covered && e.touches.length === 1 && !document.querySelector("dialog[open]") ? e.touches[0] : undefined;
  }}
  ontouchend={(e) => {
    const end = e.changedTouches[0];
    if (touch && end && !onBrowserEdge(touch.clientX, innerWidth))
      step(stepOfSwipe(end.clientX - touch.clientX, end.clientY - touch.clientY));
    touch = undefined;
  }}
/>
{#snippet volume()}
  <SoundCue
    ><IconButton
      icon={$sound.muted ? "muted" : "sound"}
      overClip
      label={$sound.muted ? words.sound.turnOn : words.sound.turnOff}
      aria-pressed={!$sound.muted}
      onclick={toggle}
    /></SoundCue
  >
{/snippet}
<AppShell look="over-clip">
  <div class="feed" data-plain={!item ? "" : undefined} data-feed="" data-state={feedState} data-sound-cue={$sound.cue ? "on" : "off"}>
    <TopRow overClip left={item ? volume : undefined}>
      {#snippet center()}<Tabs {tabs} value={tab} manual label={w.feeds} overClip onchange={choose} />{/snippet}
      {#snippet buttons()}<IconButton
          icon="search"
          label={words.common.search}
          overClip
          onclick={() => goto(resolve("/search"))}
        />{/snippet}
    </TopRow>
    <main>
      {#if tab === "fresh"}
        <FeedPager {covered} onclip={openGame} bind:this={pager} items={list.items} bind:index={() => index, changeIndex} bind:failed={() => failed, changeFailure} {playing}>
          {#if frame.now !== "on"}<NoConnectionCard now={frame.now} onretry={() => frame.retry()} />
          {:else if $machine === "end"}<FeedEnd {again} />
          {:else if $machine === "failed" || $machine === "moreFailed"}<FailedState
              onretry={$machine === "failed" ? again : more}
            />
          {:else}<Spinner />{/if}
        </FeedPager>
        {#if list.items.length}<FeedOverlay {item} {failed} {volume} {press} {move} />{/if}
      {:else}
        <div class="out"><FeedEnd {tab} {signin} {make} /></div>
      {/if}
    </main>
    <MenuBar current="feed" overClip onpick={(place) => (place === "feed" ? choose("fresh") : press(place))} />
    {#if share && item}<ShareCard
        open
        name={item.name}
        {link}
        signedIn={false}
        onway={way}
        onsignin={() => press("send")}
        onclose={close}
      />{/if}
    {#if ask}<SignInAskCard feed open onsignin={signin} onmake={make} onclose={close} />{/if}
  </div>
</AppShell>
<style>
  .feed,
  .out { position: absolute; inset: 0; }
  [data-plain] { background: var(--felt); }
  .out { display: grid; justify-items: center; align-content: start; padding: var(--feed-empty-top) var(--space-3) var(--feed-bottom); }
  .feed :global(button.round) { width: var(--feed-round); height: var(--feed-round); }
  @media (max-height: 31.25rem) and (orientation: landscape),
         (min-width: 68.75rem) and (min-height: 37.5rem) {
    .out { padding-bottom: var(--space-2); }
  }
</style>
