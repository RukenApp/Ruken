<!-- Xbox Game Pass full-screen player, entered from the Reels clip. -->
<script lang="ts">
  import { getContext, onMount, tick, untrack } from "svelte";
  import { PAD_MENU } from "../../lib/pad/pad-focus.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { createAsks } from "./asks.ts";
  import { runsUnreal } from "./frame.ts";
  import { beatResult, createBeatReporter } from "./attention.ts";
  import { FIRST_PLACE, type TabPlace } from "./menu-tab.ts";
  import type { GameNote, GamePreview, MakeReporter, OwnedExtra, PlayFrom, PlayStore } from "./ports.ts";
  import EdgeTab from "./EdgeTab.svelte";
  import GameFrame from "./GameFrame.svelte";
  import GameLoadingCard, { type Loading } from "./GameLoadingCard.svelte";
  import PlayCard, { type Panel } from "./PlayCard.svelte";

  type State = Loading | "playing" | "paused" | "needs-browser";
  let {
    game,
    frameUrl,
    session,
    onback,
    playFrom,
    reporter,
    threads,
    sample,
  }: {
    game: GamePreview;
    frameUrl: string;
    /** It runs on threads, which some browsers don't give a game here. */ threads?: boolean;
    session: { id: string; token: string };
    onback: () => void;
    playFrom?: PlayFrom;
    reporter?: MakeReporter;
    sample?: {
      state: State;
      place?: TabPlace;
      dragging?: boolean;
      panel?: Panel;
      muted?: boolean;
      note?: GameNote;
      offline?: boolean;
      full?: boolean;
      noControls?: boolean;
      report?: "busy" | "failed" | "picked";
    };
  } = $props();

  let now = $state<State>(untrack(() => sample?.state ?? "getting-ready"));
  let frame: GameFrame | undefined = $state();
  let tab: EdgeTab | undefined = $state();
  let side = $state(untrack(() => sample?.place?.side ?? FIRST_PLACE.side));
  let ready = $state(untrack(() => !!sample && !sample.noControls));
  let muted = $state(untrack(() => sample?.muted ?? false));
  let full = $state(false),
    canFull = $state(false),
    offline = $state(false);
  let moving = $state(false),
    unfit = false,
    loaded = false,
    restarting = false;
  let from = $state<string>();
  let failures = 0;
  let attempt = $state(0);
  const active = $derived(now === "playing" || now === "paused");
  let look = () => {};
  // One note at a time, and only over a game being played: the paused card would cover it.
  let notes = $state.raw<GameNote[]>(untrack(() => (sample?.note ? [sample.note] : [])));
  const note = $derived(now === "playing" ? notes[0] : undefined);
  let PlayNote = $state.raw<typeof import("./PlayNote.svelte").default>();
  let NeedsBrowser = $state.raw<typeof import("./NeedsBrowser.svelte").default>();
  const tell = (...next: GameNote[]) => {
    notes = [...notes, ...next];
    load();
  };
  const reports = untrack(() => reporter?.(session, next => tell(next)));
  onMount(() => reports?.close);

  const store = getContext<PlayStore | undefined>("play-store");
  const asks = createAsks();
  /** What the game is told. Nothing bought is ever taken away, so it only grows. */
  let owned = untrack(() => store?.owned ?? []);
  /** Whether that was read. Until it is, the game is told nothing of it, and what turns up then wasn't bought just now. */
  let known = untrack(() => !!store?.owned);
  /** The game has the kit, which has said that it is ready. Only the kit is told what this person owns. */
  let kit = false;
  let buying = $state.raw<{ code: string; opened: boolean }>();
  /** While this holds, a press does nothing: it was meant for the game. */
  let resting = $state(false);
  let rest: ReturnType<typeof setTimeout> | undefined;
  /** Each finger or button that went down while presses rested, so letting it go presses nothing either. */
  let early: { pointerId: number; lifted?: true }[] = [];
  /** How long after a finger is lifted its own click can still come. */
  const CLICK_MS = 500;
  const REST_MS = 1000;
  /** A mouse that only moves counts as steering for this long after the card opens. A hand that rests on it may never lie still. */
  const MOVES_MS = 3000;
  let openedAt = 0;

  /** Fetched with the first note, when the connection has just brought it. If it doesn't come, the next note asks again. */
  function load() {
    if (!PlayNote)
      void import("./PlayNote.svelte").then(
        file => {
          PlayNote = file.default;
        },
        () => {},
      );
  }
  function start() {
    if (loaded && !moving && now === "getting-ready") {
      now = "playing";
      if (restarting) frame?.send({ type: "ruken:restart" });
      restarting = false;
    }
  }
  function fail() {
    if (now !== "getting-ready") return;
    moving = false;
    now = ++failures === 1 ? "failed" : "failed-again";
  }
  /** A game this browser can't run never gets as far as its frame. */
  function needsBrowser() {
    now = "needs-browser";
    void import("./NeedsBrowser.svelte").then(
      file => {
        NeedsBrowser = file.default;
      },
      () => {
        now = "failed";
      },
    );
  }
  function retry() {
    if (unfit) return needsBrowser();
    attempt++;
    loaded = ready = kit = false;
    now = "getting-ready";
  }
  function restart() {
    failures = 0;
    restarting = true;
    retry();
  }
  function onready(sound?: boolean) {
    // The kit always says whether its game takes sound, and keeps what the game reports until it is answered. A ready
    // without `sound` comes from a game made without the kit: it takes sound, and hears of it once it isn't as the game began.
    ready ||= sound ?? true;
    kit ||= sound !== undefined;
    if (muted || sound !== undefined) frame?.send({ type: "ruken:mute", muted });
    if (known && sound !== undefined) frame?.send({ type: "ruken:owned", codes: owned });
    if (now === "paused") frame?.send({ type: "ruken:pause" });
  }
  function mute() {
    muted = !muted;
    frame?.send({ type: "ruken:mute", muted });
  }
  function pause() {
    now = "paused";
    look();
    frame?.send({ type: "ruken:pause" });
  }
  function open(place: TabPlace) {
    side = place.side;
    pause();
  }
  async function keep() {
    now = "playing";
    frame?.send({ type: "ruken:resume" });
    await tick();
    frame?.takeFocus();
  }
  // --- Buying (spec slice 9, section 5) ---

  function own(extras: OwnedExtra[], isNew: boolean) {
    const fresh = extras.filter(({ code }) => !owned.includes(code));
    // Owning nothing is worth saying once, when it is first known.
    if (!fresh.length && isNew) return;
    owned = [...owned, ...fresh.map(({ code }) => code)];
    if (kit) frame?.send({ type: "ruken:owned", codes: owned });
    if (isNew) tell(...fresh.map(({ name }) => ({ kind: "owned", name, test: store?.test }) as const));
  }
  /** Reads what this person owns again. It finds a payment whose answer was lost. */
  async function recheck() {
    if (!store?.there) return;
    const extras = await store.read(),
      before = known;
    known = true;
    own(extras, before);
  }
  async function ask(code: string) {
    const free = () => now === "playing" && !!store?.there && !owned.includes(code);
    if (
      !(await asks.take(free, async () => {
        await recheck();
        return store!.mayOpen(code);
      }))
    )
      return;
    buying = { code, opened: true };
    openedAt = performance.now();
    pause();
    frame?.send({ type: "ruken:buy-card", open: true });
    hold();
  }
  /** The card has gone: closed, or paid. A card the game opened gives way to the game, and so does one that was paid. */
  async function endBuy(bought?: OwnedExtra) {
    const { code, opened } = buying ?? {};
    buying = undefined;
    resting = false;
    early = [];
    asks.quiet();
    if (opened) frame?.send({ type: "ruken:buy-card", open: false });
    if (bought) own([bought], true);
    if (opened || bought) await keep();
    if (bought) return;
    await recheck().catch(() => {});
    // A payment whose answer was lost may turn out to be paid, and then it wasn't a no.
    if (opened && !owned.includes(code!)) asks.closed();
  }
  /** A game can put the card where someone is pressing or steering already. So nothing on it can be pressed until a second has
   * passed in which no finger, key or gamepad did anything. */
  function hold() {
    resting = true;
    clearTimeout(rest);
    rest = setTimeout(() => {
      resting = false;
    }, REST_MS);
  }
  // What someone does in that second goes on as ever, and starts it again. A held key or direction repeats, and a gamepad's moves
  // come as arrow keys. Escape closes the card, so it doesn't count.
  $effect(() => {
    if (!resting) return;
    const events = new AbortController();
    const steer = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : event instanceof PointerEvent && !event.buttons && performance.now() - openedAt > MOVES_MS
      )
        return;
      hold();
    };
    for (const type of ["keydown", "pointerdown", "pointermove", "touchmove"])
      window.addEventListener(type, steer, { capture: true, passive: true, signal: events.signal });
    return () => events.abort();
  });
  function down({ pointerId }: PointerEvent) {
    early = early.filter(finger => finger.pointerId !== pointerId);
    if (resting) early.push({ pointerId });
  }
  /** A finger on a switched-off button makes no click, and neither does one that slid off. So what it waited for ends by itself, or the
   * next press with no finger would be taken for that one. */
  function up({ pointerId }: PointerEvent) {
    const finger = early.find(one => one.pointerId === pointerId);
    if (!finger) return;
    finger.lifted = true;
    setTimeout(() => {
      early = early.filter(one => one !== finger);
    }, CLICK_MS);
  }
  function press(event: MouseEvent) {
    // A key's click and a gamepad's come with no pointer, and `detail` 0.
    if (!resting && !(early.length && event.detail)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    // A finger that was lifted has pressed. A screen reader's click can come with a `detail` and no finger before it.
    early = early.filter(finger => !finger.lifted);
    if (resting) hold();
  }
  /** What had the focus last in a card. */
  let used: HTMLElement | undefined;
  /** A paused game is inert, and may still take the focus by itself, and the keys with it. The card on top takes it back, where it was. */
  function reclaim({ target }: Event) {
    if (target instanceof HTMLElement && target.closest("dialog[open]")) used = target;
    const taken = () => now === "paused" && document.activeElement?.matches("iframe");
    // The browser says who has it only once this event is over.
    setTimeout(() => {
      if (!taken()) return;
      const card = [...document.querySelectorAll<HTMLElement>("dialog[open]")].at(-1);
      if (used && card?.contains(used)) giveFocus(used, { preventScroll: true });
      // It may be shut away by now.
      if (taken()) giveFocus(card, { preventScroll: true });
    });
  }

  function menu() {
    if (buying || document.documentElement.dataset.padKeys) return;
    if (now === "playing" && tab) open(tab.position());
    else if (now === "paused") void keep();
  }
  async function fullscreen() {
    if (sample) {
      full = !full;
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      canFull = false;
    }
  }

  onMount(() => {
    if (sample?.note) load();
    unfit = sample ? now === "needs-browser" : !!threads && !runsUnreal();
    if (unfit) return needsBrowser();
    const connection = () => {
      offline = !navigator.onLine;
      if (!offline) void recheck().catch(() => {});
    };
    const screen = () => {
      full = !!document.fullscreenElement;
      // A paused game that fills the screen would lie over the card, and a press on it would go through to the card.
      if (now !== "paused" || !document.fullscreenElement?.matches("iframe")) return;
      hold();
      void document.exitFullscreen().catch(() => {});
    };
    canFull = sample ? !sample.noControls : !!document.fullscreenEnabled;
    full = sample?.full ?? !!document.fullscreenElement;
    offline = sample?.offline ?? !navigator.onLine;
    moving = !sample && playFrom !== "grown" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (moving && playFrom && playFrom !== "grown") {
      const { left, top, width, height } = playFrom;
      if (width && height)
        from = `translate(${left}px, ${top}px) scale(${width / innerWidth}, ${height / innerHeight})`;
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    window.addEventListener("offline", connection, options);
    window.addEventListener("online", connection, options);
    window.addEventListener(PAD_MENU, menu, options);
    document.addEventListener("fullscreenchange", screen, options);
    if (sample) return () => events.abort();
    if (!known || !store?.words) void recheck().catch(() => {});

    let stopped = false;
    const report = createBeatReporter(performance.now(), async attentive => {
      const response = await fetch("/api/play/beat", {
        method: "POST",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          session: session.id,
          token: session.token,
          attentive,
          touch: navigator.maxTouchPoints > 1,
        }),
      }).catch(() => null);
      const result = beatResult(response);
      stopped = result.stopped;
      return result.taken;
    });
    look = () => {
      if (stopped) return;
      void report(performance.now(), {
        paused: now !== "playing",
        tabShowing: !document.hidden,
        ...(frame?.attending() ?? { frameFocused: false, frameOnScreen: false }),
      });
    };
    const timer = setInterval(look, 1000);
    document.addEventListener("visibilitychange", look, options);
    return () => {
      clearInterval(timer);
      events.abort();
    };
  });
</script>

<svelte:window
  onclickcapture={press}
  onpointerdowncapture={down}
  onpointerupcapture={up}
  onpointercancelcapture={up}
  onblur={reclaim}
  onfocusin={reclaim}
/>
{#snippet extras()}
  {@render store?.list({
    read: recheck,
    onbuy: code => {
      buying = { code, opened: false };
    },
  })}
{/snippet}
<main
  data-play-screen=""
  data-pad-menu=""
  data-state={now}
  data-moving={moving ? "yes" : "no"}
  data-buying={buying && (resting ? "resting" : "open")}
>
  {#if sample && active}
    <video muted autoplay playsinline loop src={game.clips[0]?.src} aria-hidden="true"></video>
  {:else if !sample && (active || now === "getting-ready")}
    {#key attempt}
      <GameFrame
        bind:this={frame}
        {frameUrl}
        title={game.name}
        paused={now === "paused"}
        {onready}
        onearn={reports?.earn}
        onsay={reports?.say}
        onbuy={ask}
        onloaded={() => {
          loaded = true;
          start();
        }}
        onfailed={fail}
      />
    {/key}
  {/if}
  <!-- Here from the start and empty: a screen reader says only what comes into a line it knows. It stands before the tab, which is
       drawn over the note. -->
  <div role="status">
    {#if PlayNote}<PlayNote
        {note}
        stays={!!sample?.note}
        ongone={() => {
          notes = notes.slice(1);
        }}
      />{/if}
  </div>
  {#if now === "playing"}
    <EdgeTab bind:this={tab} initial={sample?.place} dragging={sample?.dragging} onopen={open} />
  {:else if now === "paused"}
    {#if !buying?.opened}
      <PlayCard
        {game}
        {side}
        {muted}
        {ready}
        {offline}
        {canFull}
        {full}
        initial={sample?.panel}
        sample={sample?.report}
        shop={store?.words && { ...store.words, list: extras, onwhole: store.whole }}
        onfull={fullscreen}
        onmute={mute}
        onkeep={keep}
        {onback}
        onrestart={restart}
      />
    {/if}
    <!-- Nobody types before the first pause, so it comes then. -->
    {#await import("../../lib/ui/GamepadKeyboard.svelte") then { default: GamepadKeyboard }}<GamepadKeyboard
      />{:catch}{/await}
  {:else if now === "needs-browser"}
    {#if NeedsBrowser}<NeedsBrowser name={game.name} {onback} />{:else}<GameLoadingCard
        {game}
        now="getting-ready"
        {onback}
        onretry={retry}
        ontold={() => {}}
      />{/if}
  {:else}
    {#key now}
      <div
        class="entry"
        class:moving
        class:clip={!!from}
        style:--from={from}
        onanimationend={event => {
          if (event.target === event.currentTarget) {
            moving = false;
            start();
          }
        }}
      >
        <GameLoadingCard {game} {now} {onback} onretry={retry} ontold={() => (now = "told-maker")} />
      </div>
    {/key}
  {/if}
  {#if buying && store}{@render store.card({ ...buying, onbought: endBuy, onclose: () => endBuy() })}{/if}
</main>

<style>
  main,
  .entry,
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  main {
    position: fixed;
    background: var(--felt-deep);
  }
  video {
    object-fit: cover;
  }
  /* Looks as dead as it is, for the second in which a press does nothing. */
  main[data-buying="resting"] :global(dialog .button) {
    opacity: 0.45;
  }
  .moving {
    animation: grow var(--move-card) var(--move-ease);
  }
  .clip {
    transform-origin: top left;
  }
  @keyframes grow {
    from {
      transform: var(--from, scale(0.85));
      border-radius: var(--radius-card);
    }
  }
</style>
