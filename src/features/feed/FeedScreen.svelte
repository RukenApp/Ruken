<!-- Instagram Reels feed, with the Game Pass menu. -->
<script lang="ts" module>
  // Counted across screens, because one tab's page can take the place of another while a newer press is on its way.
  let moves = 0;
  let landing = 0;
</script>

<script lang="ts">
  import { feedEvents } from "./feed-events.ts";
  import { getContext, onDestroy, onMount, tick, untrack } from "svelte";
  import { beforeNavigate, goto, invalidate, invalidateAll, preloadData } from "$app/navigation";
  import { match, resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import { loader } from "../../lib/machines/loader.ts";
  import { command, startCommand } from "../../lib/machines/command.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { takeFrame, type Held } from "../../lib/ui/held-clips.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import AppShell from "../../lib/ui/AppShell.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
  import { menuFirst } from "../../lib/ui/menu-first.svelte.ts";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { clipActions } from "./clip-actions.svelte.ts";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import FeedEnd, { type TabWords } from "./FeedEnd.svelte";
  import FeedOverlay from "./FeedOverlay.svelte";
  import FeedPager from "./FeedPager.svelte";
  import SoundCue from "./SoundCue.svelte";
  import { sound } from "./sound.ts";
  import { append, emptyList, goRound, type FirstPage } from "./item-list.ts";
  import { keyOf, leavesTab, pressOf } from "./presses.ts";
  import { destination, playPath, rememberPress, takePress } from "./share.ts";
  import { TABS, stepOfWheel, stepOfSwipe, tabFrom, onBrowserEdge, WHEEL_STILL, type TabKey } from "./tabs.ts";
  import type { FeedClip, FeedPage } from "./service.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    data,
    tab,
    covered = false,
    preview,
  }: {
    preview?: { phase: "removing" | "removed" | "remove-failed"; removed: string[]; notice?: typeof actions.notice };
    data: FirstPage & {
      tabWords?: TabWords;
      unseenLabel?: string;
      following?: number;
      signedIn?: boolean;
      inboxNew?: number;
    };
    tab: TabKey;
    covered?: boolean;
  } = $props();
  const words = getWords(),
    w = words.feed;
  const frame = getContext<FrameContext>(FRAME);
  const atFirst = menuFirst();
  const first = untrack(() => (tab === "fresh" ? data.first : null));
  const signedIn = $derived(data.signedIn ?? page.data.signedIn);
  const finite = $derived(tab !== "fresh" && signedIn);
  const turn = $derived(tab === "your-turn" && signedIn);
  const unseen = $derived(!!data.first?.unseen && !turn);
  /** With friends off there is one feed, and nothing to choose between. */
  const shown = $derived(TABS.filter(({ key }) => key === "fresh" || !hides("friends")));
  const tabs = $derived(
    shown.map(({ key }) => ({
      value: key,
      label: w.tabs[key],
      unseen: key === "your-turn" && unseen,
      ariaLabel: key === "your-turn" && unseen ? data.unseenLabel : undefined,
    })),
  );
  let extra = $state.raw<typeof import("./creator-posts.ts")>();
  let fresh = first,
    askedPosts = false;
  let unavailable = $state(false);
  async function posts(source?: FeedPage) {
    try {
      const api = extra ?? (await import("./creator-posts.ts"));
      // Publish the shared clip and its controls together, before the pager can snap to the first game.
      if (first?.posts?.length && fresh === first) {
        list = append(emptyList<FeedClip>(), api.together(first));
        fresh = null;
      }
      extra = api;
      unavailable = false;
      if (source) {
        const answer = await api.ask(source);
        if (source === fresh) list = { ...list, items: api.insert(list.items, answer, visible[index], true) };
      }
    } catch {
      if (!extra) unavailable = true;
    }
  }
  $effect(() => {
    if (data.first?.posts?.length && !extra) void posts();
  });
  const received = $derived(
    finite && data.first ? append(emptyList<FeedClip>(), extra?.together(data.first) ?? data.first) : null,
  );
  // Only once the feed is on screen, so counting never holds up a clip. A game page has a feed under it too.
  onMount(() => {
    if (page.data.counts)
      void import("./clip-count.ts").then(
        all => all.countClips(),
        () => {},
      );
  });
  let tabIndex = $state(0);
  let removed = $state<string[]>(untrack(() => preview?.removed ?? []));
  let phase = $state<"shown" | "removing" | "removed" | "remove-failed" | "undoing">(
    untrack(() => preview?.phase ?? "shown"),
  );
  let removal: ReturnType<typeof startCommand> | undefined;
  let notice = $state.raw<typeof actions.notice>(untrack(() => preview?.notice));
  const busy = $derived(phase === "removing" || phase === "undoing");
  $effect(() => {
    if (tab === "your-turn" && signedIn && data.first?.unseen)
      void import("../sends/sends.browser.ts").then(api => api.markSeen()).catch(() => {});
    return () => {
      removal?.leave();
      removal = notice = undefined;
      removed = [];
      phase = "shown";
      tabIndex = 0;
    };
  });
  let hidden = $state<string[]>([]);
  let taste = $state(false);
  let watching = $state(false);
  let list = $state.raw(first ? append(emptyList<FeedClip>(), first) : emptyList<FeedClip>());
  let machine = $state.raw(loader.create(first ? "ready" : "loading"));
  let index = $state(0),
    failed = $state(false),
    share = $state(false),
    ask = $state(false);
  let held = $state.raw<Held>();
  // Kit snapshots restore even an occurrence reached after many shuffled rounds.
  export function capture() {
    if (tab !== "fresh" || !list.items.length) return undefined;
    const clips = items.map(clip => {
      const { marks, maker, wishlisted } = actions.view(clip);
      // How many are playing is only true as the page comes, so Back doesn't bring an old number.
      let post = clip.post;
      if (post?.stream) {
        const stream = { ...post.stream, watching: null };
        delete stream.endedAgoMs;
        post = { ...post, says: null, stream };
      }
      return { ...clip, marks, maker, wishlisted, playing: undefined, post };
    });
    return {
      index: Math.min(index, clips.length - 1),
      items: clips,
      next: list.next,
      end: list.end,
      signedIn,
      as: page.data.using?.id,
    };
  }
  export function restore(saved?: ReturnType<typeof capture>) {
    if (!saved?.items.length || signedIn !== saved.signedIn || page.data.using?.id !== saved.as) return;
    // A first page still on its way is not for this list.
    request?.abort();
    request = undefined;
    fresh = null;
    // A maker can have changed their photo since, or been followed on their own page. The page that just came has both as they are now,
    // for those on it.
    const now = new Map(first?.clips.map(({ maker }) => [maker?.handle, maker]));
    const clips = saved.items.map(clip => {
      const { maker } = clip,
        known = maker && now.get(maker.handle);
      return maker && known ? { ...clip, maker: { ...maker, photo: known.photo, following: known.following } } : clip;
    });
    list = { ...append(emptyList<FeedClip>(), { clips, next: saved.next }), end: saved.end };
    machine = loader.create("ready");
    index = Math.min(Math.max(0, saved.index), saved.items.length - 1);
    held = takeFrame();
    const ready = !extra && saved.items.some(c => c.post) ? posts() : Promise.resolve();
    void ready.then(async () => {
      if (unavailable)
        index = Math.min(
          index - saved.items.slice(0, index).filter(c => c.post).length,
          Math.max(0, visible.length - 1),
        );
      await tick();
      pager?.restore(index);
    });
  }
  let pager: FeedPager | undefined = $state();
  const events = feedEvents(frame.capture);
  const actions = clipActions(words.locale, words.common.didntSave, events.followed, () => page.data.using);
  const target = (c: FeedClip) => (c.post ? (c.maker?.handle ? "@" + c.maker.handle : c.id) : c.slug);
  const visible = $derived(list.items.filter(c => !(unavailable && c.post) && !hidden.includes(target(c))));
  const waiting = $derived(!extra && !unavailable && (data.first?.posts?.length || list.items.some(c => c.post)));
  const items = $derived(
    waiting
      ? []
      : tab === "fresh"
        ? visible
        : (received?.items ?? []).filter(c => !hidden.includes(target(c)) && (!turn || !removed.includes(c.slug))),
  );
  const current = $derived(items[finite ? tabIndex : index]);
  const item = $derived(current && actions.view(current));
  const empty = $derived(turn ? !items.length : !data.following);
  const tabState = $derived(finite ? (item ? "ready" : empty ? "empty" : "end") : "signed-out");
  const offline = $derived(frame.now !== "on");
  // The browser can say the network is back a moment before anything answers, so the feed asks a few more times by itself.
  let asks = 0;
  $effect(() => {
    if (frame.now !== "still" || !asks) return;
    asks--;
    const again = setTimeout(() => frame.retry(), 1000);
    return () => clearTimeout(again);
  });
  /** Signing in, as a page of its own. Opened over the feed, the clip there keeps playing. */
  const behindSheet = $derived(/^\/(sign-in|sign-up|forgot-password)$/.test(page.url.pathname));
  const link = $derived(page.url.origin + "/g/" + item?.slug);
  const feedState = $derived(
    offline
      ? "offline"
      : tab !== "fresh" || (item && ($machine === "end" || $machine === "loadingMore" || $machine === "moreFailed"))
        ? "ready"
        : $machine,
  );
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
      lastButton = event.target.closest<HTMLElement>("button, a[href]");
      if (
        event.detail &&
        document.activeElement instanceof HTMLElement &&
        document.activeElement.matches(":focus-visible")
      )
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
  // The last thing someone does wins. Kit gives a press its turn only when the server has said which page it is for, so
  // an early press could take the screen from a later one. So a page loads to one side, and the account sheet gets its
  // answer, and each goes ahead only if nothing else has moved since.
  let picked = $derived(tab);
  function stay() {
    pager?.dropTap();
    picked = tab;
    frame.onTheWay();
    return ++moves;
  }
  const asked: string[] = [];
  const search = () => go(resolve("/search"));
  async function go(path: string, options?: Parameters<typeof goto>[1]) {
    const mine = stay();
    let to = path,
      moved = false;
    notice = undefined;
    frame.onTheWay(path);
    try {
      // Kit keeps an answer nobody went to, and a request that is stuck, for the next time the page is asked for.
      // Invalidating throws that away. This matches no load, so none runs again, and `true` keeps the page's state.
      if (asked.includes(path)) await invalidate(() => false, true);
      if (mine !== moves) return;
      asked.push(path);
      await Promise.race([
        // A page that leads on, as You does to someone's own address, would still have to come after the press has had its turn.
        preloadData(path).then(answer => {
          // Kit keeps one page that is on its way, and by now it may be a later press's.
          if (mine !== moves || answer.type !== "redirect" || !answer.location.startsWith("/")) return;
          to = answer.location;
          // They switched account in another tab, and this one has no such feed. The page is still the last account's, so all of it is read again.
          moved = path.startsWith("/feed");
          if (moved) return;
          asked.push(to);
          return preloadData(to);
        }),
        new Promise((_, late) => setTimeout(() => late(new Error("Too long")), WAIT_BUDGET_MS)),
      ]);
    } catch {
      if (mine !== moves) return;
      stay();
      frame.lost(path, () => void go(path, options));
      return;
    }
    if (mine !== moves) return;
    if (item) sound.leave();
    if (path.startsWith("/feed")) landing = mine;
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- every caller resolves its path
    await goto(to, moved ? { ...options, invalidateAll: true } : options);
    if (landing === mine) landing = 0;
  }
  /** The game's page is on its way while a finger may still tap again. */
  function fetchGame() {
    if (!item) return;
    const path = resolve("/g/[slug]", { slug: item.slug });
    fetching = path;
    if (!asked.includes(path)) void preloadData(path).catch(() => {});
  }
  /** Something else came before the game opened. Its page is asked for again next time, because a like or a follow may have changed it. */
  function dropGame() {
    asked.push(fetching);
  }
  let fetching = "";
  function openGame() {
    if (item) void go(resolve("/g/[slug]", { slug: item.slug }), { state: { fromClip: true } });
  }
  function openMaker() {
    if (item?.maker) void go(resolve("/[handle=at]", { handle: "@" + item.maker.handle }));
  }
  function remove(slug: string, undoId?: string) {
    if (busy) return;
    close();
    actions.dismiss();
    const task = startCommand(async id => {
      const response = undoId
        ? await (await import("../actions/actions.browser.ts")).undo(undoId)
        : await (await import("../sends/sends.browser.ts")).removeFromYourTurn(slug, id);
      return response.ok && (await response.json())[undoId ? "undone" : "removed"] === true;
    });
    removal = task;
    task.machine.subscribe(state => {
      if (state === "queued" || state === "sending") {
        notice = undefined;
        phase = undoId ? "undoing" : "removing";
      } else if (state === "failed") {
        phase = undoId ? "removed" : "remove-failed";
        notice = {
          kind: "failed",
          message: undoId ? words.common.didntUndo : words.common.didntSave,
          onretry: task.retry,
        };
      } else if (state === "done") {
        if (undoId) {
          removed = removed.filter(game => game !== slug);
          const at = items.findIndex(game => game.slug === slug);
          if (at >= 0) {
            tabIndex = at;
            void tick().then(() => pager?.restore(at));
            restorePlay();
          }
          phase = "shown";
        } else {
          const at = items.findIndex(game => game.slug === slug);
          if (at >= 0 && at < tabIndex) tabIndex--;
          removed.push(slug);
          phase = "removed";
          notice = { kind: "undo", message: data.tabWords!.removed!, onundo: () => remove(slug, task.pendingId!) };
        }
      }
    });
    task.tap();
  }
  function press(kind: string, replay = false) {
    pager?.dropTap();
    if (item?.post && !extra) return;
    if (!leavesTab(kind, signedIn)) stay();
    const does = pressOf(kind, { signedIn, item, turn: !!turn });
    if (typeof does === "object" && "go" in does) return go(resolve(does.go));
    if (does === "game") return openGame();
    if (does === "maker") return openMaker();
    if (!share && !taste && !watching) opener = pressedButton();
    if (does === "watch") {
      watching = true;
      return;
    }
    if (kind !== "follow" || !signedIn) watching = false;
    share = does === "share";
    if (share) return;
    if (does === "more") {
      taste = true;
      return;
    }
    if (item && does === "remove") return remove(item.slug);
    // A short tick under the finger, on the phones that have one.
    if (typeof does === "object") navigator.vibrate?.(10);
    if (item && typeof does === "object")
      return actions.tap(item, does.mark, replay, item.post ? extra?.mark : undefined);
    if (item && does === "play" && play(item)) return;
    sendingAfterSignIn = kind === "send";
    askToSignIn(kind);
  }
  /** Keeps the press, which goes on once they are in. */
  function askToSignIn(kind: string) {
    rememberPress(item?.slug ?? "", kind, page.url.pathname + page.url.search, item?.post?.id);
    if (guard.can("signedOut")) ask = guard.send("signedOut") === "askSignIn";
  }
  /** Where the focus goes back to when a card closes. */
  const pressedButton = () =>
    document.activeElement instanceof HTMLElement && document.activeElement.closest("button, a[href]")
      ? document.activeElement
      : lastButton;
  /** Counts a play, and opens the game for someone signed in. False when they have to sign in first. */
  function play(clip: FeedClip) {
    events.play(clip.id);
    if (clip.post) extra?.count(clip.post.id, true);
    if (!signedIn) return false;
    const box = document.querySelector("[data-current=true] video")?.getBoundingClientRect();
    const playFrom = box && { left: box.left, top: box.top, width: box.width, height: box.height };
    void go(playPath(clip.slug, clip.post?.id, page.data.counts && !page.route.id?.startsWith("/feed")), {
      state: { playFrom },
    });
    return true;
  }
  function close(keep = false) {
    if (guard.can("close")) guard.send("close");
    if (!keep) takePress();
    ask = taste = share = watching = false;
    if (showFocus()) void tick().then(() => giveFocus(opener, { preventScroll: true }));
    else {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      opener?.blur();
    }
  }
  let sendingAfterSignIn = false;
  async function account(path: "/sign-in" | "/sign-up") {
    const mine = stay();
    const address = page.url.pathname + page.url.search;
    const next = sendingAfterSignIn ? address : destination(address, !!page.data.counts);
    close(true);
    // Held here on the way to the sheet, so that it's gone when something else comes first.
    const press = takePress();
    await match(path).catch(() => {});
    if (mine !== moves) return;
    if (press) rememberPress(press.game, press.kind, press.address, press.post);
    void goto(resolve(`${path}?next=${encodeURIComponent(next)}`), {
      shallow: true,
      reset: false,
      state: { account: true, revealed: page.state.revealed },
    });
  }
  // They left the sign-in sheet without signing in, so the press is over. Kept, it would come true whenever the feed is theirs.
  let signing = false;
  $effect(() => {
    const open = !!page.shallow && !!page.state.account;
    if (signing && !open && !signedIn) takePress();
    signing = open;
  });
  // The sheet's own links lead to other pages, which ends the press too. Signing in comes back to this one.
  beforeNavigate(({ to, shallow }) => {
    if (signing && !shallow && to?.url.pathname !== page.url.pathname) takePress();
  });
  $effect(() => {
    if (covered || page.shallow || ask || !item || !signedIn || (data.first?.posts && !extra)) return;
    const saved = takePress();
    if (!saved || saved.address !== page.url.pathname + page.url.search) return;
    // Sign-in can change the order and who can see or follow the maker.
    const refreshed = data.first;
    if (tab === "fresh" && refreshed && !saved.post) {
      const at = refreshed.clips.findIndex(clip => clip.slug === saved.game);
      if (at >= 0) {
        list = append(emptyList<FeedClip>(), refreshed);
        index = at;
        void tick().then(() => pager?.restore(at));
      }
    }
    if (item?.slug === saved.game && item.post?.id === saved.post) untrack(() => press(saved.kind, true));
  });
  const signin = () => account("/sign-in");
  const make = () => account("/sign-up");
  function choose(value: string) {
    const next = shown.find(t => t.key === value);
    if (!next || (next.key === tab && page.url.pathname === next.href)) return stay();
    const going = go(resolve(next.href), { reset: false });
    picked = next.key;
    return going;
  }
  // The tab list says nothing when the lit tab is pressed. That one stops whatever is on its way, and a stuck tab goes
  // out here, so the same press asks for it again.
  function pressLit(event: Event) {
    if (event.target instanceof Element && event.target.closest("[role=tab][aria-selected=true]")) stay();
  }
  function step(by: 1 | -1 | null) {
    const next = by && tabFrom(tab, by, shown);
    if (next) choose(next.key);
  }
  let wheel = WHEEL_STILL;
  // Its numbers, not the touch itself: Safari moves the same touch along.
  let touch: { clientX: number; clientY: number } | undefined;
  function swipe(event: WheelEvent) {
    if (covered || document.querySelector("dialog[open]") || event.ctrlKey) return;
    if (
      event.deltaY &&
      document.activeElement instanceof HTMLElement &&
      document.activeElement.matches(":focus-visible")
    )
      document.activeElement.blur();
    const result = stepOfWheel(wheel, event.deltaX, event.deltaY, event.timeStamp);
    wheel = result.swipe;
    step(result.step);
  }
  function key(event: KeyboardEvent) {
    const held = event.altKey || event.ctrlKey || event.metaKey;
    if (covered || event.defaultPrevented || held || document.querySelector("dialog[open]")) return;
    const focus = document.activeElement;
    const does = keyOf({
      key: event.key.toLowerCase(),
      isTrusted: event.isTrusted,
      pages: tab === "fresh" || !!finite,
      hasItem: !!item,
      inTabs: !!focus?.closest("[role=tablist]"),
      onButton: !!focus?.closest("button"),
      onLink: !!focus?.closest("a"),
    });
    if (!does) return;
    event.preventDefault();
    if (does === "next") move(1);
    else if (does === "back") move(-1);
    else if (does === "focusNext") focusBeside(focus, 1);
    else if (does === "focusBack") focusBeside(focus, -1);
    else if (does === "play") {
      const button = document.querySelector<HTMLElement>(".info .play");
      button?.focus();
      if (!event.repeat) button?.click();
    } else if (event.repeat) return;
    else if (does === "sound") toggle();
    else if (does === "repost") {
      if (!hides("reposts")) press("repost");
    } else openGame();
  }
  /** Goes to the button beside the one in focus, around the ends, or to the clip's main one. */
  function focusBeside(focus: Element | null, by: 1 | -1) {
    const buttons = [
      ...document.querySelectorAll<HTMLElement>("main button,main a[href],header button,nav button,nav a.item"),
    ].filter(b => b.offsetWidth && !b.closest("[inert], [role=tablist]"));
    const from = buttons.indexOf(focus as HTMLElement);
    const target =
      from < 0
        ? (buttons.find(b => b.matches("main [data-pad-first]")) ?? buttons.at(by < 0 ? -1 : 0))
        : buttons[(from + by + buttons.length) % buttons.length];
    target?.focus({ preventScroll: true });
  }
  function move(by: number) {
    if (!document.activeElement?.closest(".info,.rail")) {
      const { pad, way } = document.documentElement.dataset;
      document.querySelector<HTMLElement>(".info .play")?.focus({
        preventScroll: true,
        focusVisible: pad === "on" || way === "keys",
      });
    }
    pager?.move(by);
  }
  let request: AbortController | undefined;
  /** The server answered, and not with the feed, so nothing is wrong with the person's connection. */
  let broke = $state(false);
  async function load(task: (signal: AbortSignal) => Promise<FeedPage | null | undefined>) {
    request?.abort();
    const mine = (request = new AbortController());
    broke = false;
    // Reserve the rest of the shared budget for rendering the retry state.
    const timer = setTimeout(() => mine.abort(), WAIT_BUDGET_MS * 0.9);
    try {
      const result = await Promise.race([
        task(mine.signal),
        new Promise<null>(resolve => (mine.signal.onabort = () => resolve(null))),
      ]);
      if (request !== mine) return;
      broke = result === undefined;
      if (!result) throw new Error();
      list = append(list, { ...result, clips: result.clips.filter(clip => !hidden.includes(clip.slug)) });
      if (result.postsSeed) fresh = result;
      if (result.posts?.length) {
        if (!extra) await posts();
        if (request !== mine) return;
        if (extra) list = { ...list, items: extra.insert(list.items, result.posts, visible[index]) };
      }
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
    void load(async signal => {
      const response = await fetch("/api/feed?after=" + encodeURIComponent(list.next ?? ""), { signal });
      return response.ok ? response.json() : response.status < 500 ? null : undefined;
    });
  }
  async function refresh() {
    await invalidateAll();
    return data.first;
  }
  function again() {
    askedPosts = false;
    unavailable = false;
    fresh = null;
    index = 0;
    list = emptyList<FeedClip>();
    machine = loader.create();
    void load(refresh);
  }
  $effect(() => {
    if (covered || tab !== "fresh" || offline || waiting) return;
    if ($machine === "loading" && !request)
      void load(data.first === undefined ? refresh : () => Promise.resolve(data.first));
    if ($machine !== "ready") return;
    const count = items.length;
    if (list.end) {
      // Fresh never ends (the owner, 2026-12-20). Only a feed with nothing to show does.
      if (!count) machine.send("end");
      else if (index >= count - 2) list = goRound(list, items);
    } else if ((index > 0 && index >= count - 2) || index === count) more();
  });
  $effect(() => {
    if (
      !item &&
      showFocus() &&
      (finite || $machine === "end" || offline || $machine === "moreFailed" || $machine === "failed")
    ) {
      void tick().then(() => giveFocus(document.querySelector<HTMLElement>(".last button"), { preventScroll: true }));
    }
  });
  // Capture modality before the outgoing button becomes inert or unmounts.
  function restorePlay() {
    const visible = document.activeElement?.matches(":focus-visible") || document.documentElement.dataset.pad === "on";
    void tick().then(() =>
      giveFocus(document.querySelector<HTMLElement>(".info .play"), {
        preventScroll: true,
        focusVisible: visible,
      }),
    );
  }
  // The controls belong to a tab's pager. Someone on them who changes tab with a shoulder button goes on from the next Play.
  $effect.pre(() => {
    void tab;
    if (document.activeElement?.closest(".info,.rail")) restorePlay();
  });
  function changeIndex(next: number) {
    if (watching) return;
    if (next && !finite && !askedPosts && fresh?.postsSeed) {
      askedPosts = true;
      void posts(fresh);
    }
    if (!item && items[next] && document.activeElement?.closest(".last")) restorePlay();
    if (finite) tabIndex = next;
    else index = next;
  }
  function hideGame(slug: string) {
    const before = (clips: FeedClip[], at: number) => clips.slice(0, at).filter(c => target(c) === slug).length;
    index -= before(visible, index);
    if (finite) tabIndex -= before(items, tabIndex);
    hidden.push(slug);
    close();
  }
  function changeFailure(bad: boolean) {
    if (bad && document.activeElement?.closest(".rail")) restorePlay();
    failed = bad;
  }
  onDestroy(() => {
    // Leaving drops what is on its way, but not a press newer than the tab that is taking this one's place.
    if (!landing || landing === moves) moves++;
    actions.leave();
    request?.abort();
    request = undefined;
    if (typeof window !== "undefined" && item) sound.leave();
  });
</script>

<svelte:window
  onoffline={() => (asks = 0)}
  ononline={() => {
    if (offline && item) {
      asks = 3;
      frame.retry();
    }
  }}
  onclickcapture={event => {
    rememberOpener(event);
    pressLit(event);
  }}
  onkeydowncapture={event => {
    if (event.key === "Enter" || event.key === " ") pressLit(event);
  }}
  onpopstate={stay}
  onkeydown={key}
  onwheel={swipe}
  ontouchstart={e => {
    const one =
      !covered && e.touches.length === 1 && !document.querySelector("dialog[open]") ? e.touches[0] : undefined;
    touch = one && { clientX: one.clientX, clientY: one.clientY };
  }}
  ontouchend={e => {
    const end = e.changedTouches[0];
    if (touch && end && !onBrowserEdge(touch.clientX, innerWidth))
      step(stepOfSwipe(end.clientX - touch.clientX, end.clientY - touch.clientY));
    touch = undefined;
  }}
/>
{#snippet volume()}
  <SoundCue>
    <IconButton
      icon={$sound.muted ? "muted" : "sound"}
      overClip
      label={$sound.muted ? words.sound.turnOn : words.sound.turnOff}
      aria-pressed={!$sound.muted}
      onclick={toggle}
    />
  </SoundCue>
{/snippet}
<AppShell look="over-clip">
  <div
    class="feed"
    data-plain={!item ? "" : undefined}
    data-feed=""
    data-state={feedState}
    data-sound-cue={$sound.cue ? "on" : "off"}
  >
    {#snippet menu()}
      <MenuBar
        current="feed"
        overClip
        inboxNew={data.inboxNew ?? page.data.inboxNew ?? 0}
        using={page.data.using}
        onsearch={search}
        onpick={place => (place === "feed" ? choose("fresh") : press(place))}
      />
    {/snippet}
    {#if atFirst.now}{@render menu()}{/if}
    <TopRow overClip left={item ? volume : undefined}>
      {#snippet center()}{#if tabs.length > 1}
          <Tabs {tabs} bind:value={picked} manual label={w.feeds} overClip onchange={choose} />
        {/if}{/snippet}
      {#snippet buttons()}<IconButton
          icon="search"
          label={words.common.search}
          overClip
          data-in-menu=""
          onclick={search}
        />{/snippet}
    </TopRow>
    <main data-tab={tab} data-state={tab === "fresh" ? feedState : tabState}>
      {#if tab === "fresh" || finite}
        <div data-turn={turn ? "" : undefined} data-state={turn ? phase : undefined}>
          {#key tab}
            <FeedPager
              covered={covered || watching}
              still={behindSheet}
              onclip={openGame}
              onfirst={fetchGame}
              ondropped={dropGame}
              onlike={() => item && !item.marks.liked && press("like", true)}
              onhold={hides("taste") ? undefined : () => press("more")}
              onpull={tab === "fresh" && !offline ? again : undefined}
              bind:this={pager}
              {items}
              bind:index={() => (finite ? tabIndex : index), changeIndex}
              bind:held
              bind:failed={() => failed, changeFailure}
              {playing}
            >
              {#if frame.now !== "on"}<NoConnectionCard now={frame.now} onretry={() => frame.retry()} />
              {:else if waiting}<Spinner />
              {:else if finite}<FeedEnd {tab} tabWords={data.tabWords} {empty} back={() => choose("fresh")} />
              {:else if $machine === "end"}<FeedEnd {again} />
              {:else if $machine === "failed" || $machine === "moreFailed"}
                <FailedState
                  line={broke ? words.pageBroke.line : undefined}
                  onretry={$machine === "failed" ? again : more}
                />
              {:else}<Spinner />{/if}
              {#snippet controls()}
                {#if items.length}<FeedOverlay
                    tabWords={data.tabWords}
                    removing={busy}
                    {item}
                    {failed}
                    {volume}
                    {press}
                    {move}
                    info={item?.post ? extra?.Info : undefined}
                  />{/if}
              {/snippet}
            </FeedPager>
          {/key}
        </div>
      {:else}
        <div class="out"><FeedEnd {tab} {signin} {make} /></div>
      {/if}
    </main>
    {#if !atFirst.now}{@render menu()}{/if}
    {#snippet feedback()}
      {#if notice}
        {#key notice}<Toast stays={!!preview} {...notice} place="top" ongone={() => (notice = undefined)} />{/key}
      {:else if actions.notice}
        {#key actions.notice}<Toast {...actions.notice} place="top" ongone={actions.dismiss} />{/key}
      {/if}
    {/snippet}
    {#if !watching}{@render feedback()}{/if}
    {#if item?.post && extra && (taste || share || watching)}
      {#await extra.loadPanel() then Panel}
        <Panel
          {signedIn}
          notice={feedback}
          {share}
          {watching}
          {press}
          {item}
          onclose={close}
          onhide={() => item && hideGame(target(item))}
        />
      {:catch}<FailedState onretry={close} />{/await}
    {:else if taste && item}
      {#await import("./TasteCard.svelte") then card}
        <card.default
          removeLabel={data.tabWords?.removeLabel}
          onremove={() => press("remove")}
          game={item}
          onclose={close}
          onhide={hideGame}
        />
      {:catch}<FailedState onretry={close} />{/await}
    {:else if share && item}
      {#await import("./share-card.ts") then card}
        <card.SendCard
          open
          game={item.slug}
          name={item.name}
          {link}
          {signedIn}
          onsent={events.sent}
          onway={key => card.shareVia(key, w.message(item!.name), link)}
          onsignin={() => press("send")}
          onclose={close}
        />
      {:catch}<FailedState onretry={close} />{/await}
    {/if}
    {#if ask}<SignInAskCard feed open onsignin={signin} onmake={make} onclose={close} />{/if}
  </div>
</AppShell>

<style>
  @media (orientation: portrait) and (max-width: 37.5rem), (max-width: 29.99rem) {
    .feed {
      --clip-middle: 35%;
    }
    :global(body:has([data-feed]) .toast.top) {
      left: var(--feed-edge);
      max-width: calc(100% - var(--feed-clear) - var(--feed-edge));
      transform: none;
    }
  }
  .feed,
  .out {
    position: absolute;
    inset: 0;
  }
  [data-plain] {
    background: var(--felt);
  }
  .out {
    display: grid;
    justify-items: center;
    align-content: start;
    padding: var(--feed-empty-top) var(--space-3) var(--feed-bottom);
  }
  .feed :global(button.round) {
    width: var(--feed-round);
    height: var(--feed-round);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape),
    (min-width: 68.75rem) and (min-height: 37.5rem) {
    .out {
      padding-bottom: var(--space-2);
    }
  }
</style>
