<!-- Xbox Game Pass full-screen player, entered from the Reels clip. -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { PAD_MENU } from "../../lib/pad/pad-focus.ts";
  import GamepadKeyboard from "../../lib/ui/GamepadKeyboard.svelte";
  import { createBeatReporter } from "./attention.ts";
  import { FIRST_PLACE, type TabPlace } from "./menu-tab.ts";
  import type { GameNote, GamePreview, MakeReporter, PlayFrom } from "./ports.ts";
  import EdgeTab from "./EdgeTab.svelte";
  import GameFrame from "./GameFrame.svelte";
  import GameLoadingCard, { type Loading } from "./GameLoadingCard.svelte";
  import PlayCard, { type Panel } from "./PlayCard.svelte";

  type State = Loading | "playing" | "paused";
  let { game, frameUrl, session, onback, playFrom, reporter, sample }: {
    game: GamePreview; frameUrl: string; session: { id: string; token: string }; onback: () => void;
    playFrom?: PlayFrom; reporter?: MakeReporter;
    sample?: { state: State; place?: TabPlace; dragging?: boolean; panel?: Panel; muted?: boolean; note?: GameNote;
      offline?: boolean; full?: boolean; noControls?: boolean; report?: "busy" | "failed" | "picked" };
  } = $props();

  let now = $state<State>(untrack(() => sample?.state ?? "getting-ready"));
  let frame: GameFrame | undefined = $state();
  let tab: EdgeTab | undefined = $state();
  let side = $state(untrack(() => sample?.place?.side ?? FIRST_PLACE.side));
  let ready = $state(untrack(() => !!sample && !sample.noControls));
  let muted = $state(untrack(() => sample?.muted ?? false));
  let full = $state(false), canFull = $state(false), offline = $state(false);
  let moving = $state(false), loaded = false, restarting = false;
  let from = $state<string>();
  let failures = 0;
  let attempt = $state(0);
  const active = $derived(now === "playing" || now === "paused");
  let look = () => {};
  // One note at a time, and only over a game being played: the paused card would cover it.
  let notes = $state.raw<GameNote[]>(untrack(() => sample?.note ? [sample.note] : []));
  const note = $derived(now === "playing" ? notes[0] : undefined);
  let PlayNote = $state.raw<typeof import("./PlayNote.svelte").default>();
  const reports = untrack(() => reporter?.(session, next => { notes = [...notes, next]; load(); }));

  /** Fetched with the first note, when the connection has just brought it. If it doesn't come, the next note asks again. */
  function load() {
    if (!PlayNote) void import("./PlayNote.svelte").then(file => { PlayNote = file.default; }, () => {});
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
  function retry() {
    attempt++;
    loaded = ready = false;
    now = "getting-ready";
  }
  function restart() {
    failures = 0;
    restarting = true;
    retry();
  }
  function onready(sound?: boolean) {
    // The kit always says whether its game takes sound, and keeps what the game reports until it is answered. A ready
    // without `sound` comes from a game made without the kit: it takes sound, and is told only what has changed.
    ready ||= sound ?? true;
    if (muted || sound !== undefined) frame?.send({ type: "ruken:mute", muted });
    if (now === "paused") frame?.send({ type: "ruken:pause" });
  }
  function mute() {
    muted = !muted;
    frame?.send({ type: "ruken:mute", muted });
  }
  function open(place: TabPlace) {
    side = place.side;
    now = "paused";
    look();
    frame?.send({ type: "ruken:pause" });
  }
  async function keep() {
    now = "playing";
    frame?.send({ type: "ruken:resume" });
    await tick();
    frame?.takeFocus();
  }
  function menu() {
    if (document.documentElement.dataset.padKeys) return;
    if (now === "playing" && tab) open(tab.position());
    else if (now === "paused") void keep();
  }
  async function fullscreen() {
    if (sample) { full = !full; return; }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      canFull = false;
    }
  }

  onMount(() => {
    if (sample?.note) load();
    const connection = () => offline = !navigator.onLine;
    const screen = () => full = !!document.fullscreenElement;
    canFull = sample ? !sample.noControls : !!document.fullscreenEnabled;
    full = sample?.full ?? !!document.fullscreenElement;
    offline = sample?.offline ?? !navigator.onLine;
    moving = !sample && playFrom !== "grown" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (moving && playFrom && playFrom !== "grown") {
      const { left, top, width, height } = playFrom;
      if (width && height) from = `translate(${left}px, ${top}px) scale(${width / innerWidth}, ${height / innerHeight})`;
    }
    const events = new AbortController();
    const options = { signal: events.signal };
    window.addEventListener("offline", connection, options);
    window.addEventListener("online", connection, options);
    window.addEventListener(PAD_MENU, menu, options);
    document.addEventListener("fullscreenchange", screen, options);
    if (sample) return () => events.abort();

    let stopped = false;
    const report = createBeatReporter(performance.now(), async attentive => {
      const response = await fetch("/api/play/beat", {
        method: "POST", keepalive: true, headers: { "content-type": "application/json" },
        body: JSON.stringify({ session: session.id, token: session.token, attentive }),
      }).catch(() => null);
      stopped = response?.status === 404 || response?.status === 410;
      return response?.status === 204;
    });
    look = () => {
      if (stopped) return;
      void report(performance.now(), {
        paused: now !== "playing", tabShowing: !document.hidden,
        ...frame?.attending() ?? { frameFocused: false, frameOnScreen: false },
      });
    };
    const timer = setInterval(look, 1000);
    document.addEventListener("visibilitychange", look, options);
    return () => { clearInterval(timer); events.abort(); };
  });
</script>

<main data-play-screen="" data-pad-menu="" data-state={now} data-moving={moving ? "yes" : "no"}>
  {#if sample && active}
    <video muted autoplay playsinline loop src={game.clips[0]?.src} aria-hidden="true"></video>
  {:else if !sample && (active || now === "getting-ready")}
    {#key attempt}
      <GameFrame bind:this={frame} {frameUrl} title={game.name} paused={now === "paused"}
        {onready} onearn={reports?.earn} onloaded={() => { loaded = true; start(); }} onfailed={fail} />
    {/key}
  {/if}
  <!-- Here from the start and empty: a screen reader says only what comes into a line it knows. It stands before the tab, which is
       drawn over the note. -->
  <div role="status">
    {#if PlayNote}<PlayNote {note} stays={!!sample?.note} ongone={() => { notes = notes.slice(1); }} />{/if}
  </div>
  {#if now === "playing"}
    <EdgeTab bind:this={tab} initial={sample?.place} dragging={sample?.dragging} onopen={open} />
  {:else if now === "paused"}
    <PlayCard {game} {side} {muted} {ready} {offline} {canFull} {full} initial={sample?.panel} sample={sample?.report}
      onfull={fullscreen} onmute={mute} onkeep={keep} {onback} onrestart={restart} />
    <GamepadKeyboard />
  {:else}
    {#key now}
      <div class="entry" class:moving class:clip={!!from} style:--from={from} onanimationend={event => {
        if (event.target === event.currentTarget) { moving = false; start(); }
      }}>
        <GameLoadingCard {game} {now} {onback} onretry={retry} ontold={() => now = "told-maker"} />
      </div>
    {/key}
  {/if}
</main>
<style>
  main, .entry, video { position: absolute; inset: 0; width: 100%; height: 100%; overflow: hidden; }
  main { position: fixed; background: var(--felt-deep); }
  video { object-fit: cover; }
  .moving { animation: grow var(--move-card) var(--move-ease); }
  .clip { transform-origin: top left; }
  @keyframes grow { from { transform: var(--from, scale(.85)); border-radius: var(--radius-card); } }
</style>
