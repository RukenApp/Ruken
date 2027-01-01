<script lang="ts">
  import { loadFanTile, type GameFans } from "../../../features/creators/creators.browser.ts";
  import { afterNavigate, beforeNavigate, goto, invalidate, invalidateAll } from "$app/navigation";
  import { getContext, onDestroy, untrack } from "svelte";
  import { match, resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FRAME, type FrameContext } from "../../../features/shell/connection.ts";
  import { FeedScreen, shareVia } from "../../../features/feed/feed.browser.ts";
  import { GamePageScreen, loadThemeEditor, loadUntilOut } from "../../../features/games/games.browser.ts";
  import { followGame, followMaker, mark, wishlist } from "../../../features/actions/actions.browser.ts";
  import { forgetPress } from "../../../lib/sign-in-press.ts";
  import SignInAskCard from "../../../lib/ui/SignInAskCard.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickActionWords } from "../../../lib/words/actions/index.ts";
  import { pickGamePageWords } from "../../../lib/words/gamepage/index.ts";
  import PageHead from "../../../features/pages/PageHead.svelte";
  import { gameFacts } from "../../../features/pages/game-facts.ts";
  import PageFeedback from "../../PageFeedback.svelte";
  import { pageCommands } from "../../page-actions.svelte.ts";
  import type { PageProps } from "./$types";
  import type { Go } from "./go.ts";
  let { data }: PageProps = $props();
  // `data` is new whenever a part of it is read again. These change only when their own part was: a translation that comes late changes the
  // game's words alone, and the card they have open, the press being saved and the count to the release go on.
  const marks = $derived(data.actions);
  const given = $derived(data.look);
  const start = $derived(data.now);
  const shown = $derived(data.fans);
  const frame = getContext<FrameContext>(FRAME);
  // Ask only after the page is on screen. A missing tile never holds up Play.
  let fans = $state.raw<GameFans>();
  $effect(() => {
    const slug = shown;
    fans = undefined;
    if (!slug || revealed) return;
    const controller = new AbortController(),
      { signal } = controller;
    void fetch(resolve("/api/games/[slug]/fan-clips", { slug }), { signal })
      .then(response => (response.ok ? response.json() : null))
      .then(tile => {
        if (!signal.aborted && tile) fans = tile;
      })
      .catch(() => {});
    return () => controller.abort();
  });
  let look = $derived(given);
  // The game whose try card they have read. Kept when the page's data is read again.
  let read = $state<string>();
  const tried = $derived(data.tried && read !== page.params.slug);
  function readTry() {
    read = page.params.slug;
    // A reload or a copied link doesn't show it again.
    if (page.url.searchParams.has("try"))
      void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true, shallow: true, state: page.state });
  }
  const words = getWords();
  const copy = pickActionWords(words.locale);
  const actions = $derived(marks && untrack(() => controlsFor(marks)));
  function controlsFor(actions: NonNullable<typeof marks>) {
    const { game } = data;
    if (game.state !== "ready") return;
    const { name, slug, signedIn, maker } = game;
    const { handle, own } = actions;
    const commands = pageCommands("/g/" + slug, signedIn, copy.failed, data.using);
    const follow =
      handle && !own
        ? commands.toggle(
            "follow",
            actions.following,
            (id, on) => followMaker(handle, id, on),
            copy.unfollowed(maker),
            data.using ? copy.as.follow(data.using.name) : undefined,
          )
        : undefined;
    const bell = !own
      ? commands.toggle(
          "updates",
          actions.updates,
          (id, on) => followGame(slug, id, on),
          copy.stopped(name),
          copy.updates(name),
        )
      : undefined;
    const wish = commands.toggle(
      "wishlist",
      actions.wishlisted,
      async (id, on) => {
        const response = await wishlist(slug, id, on);
        // It came out since this page was read, so there is nothing to wait for: the page shows Play instead.
        if (response.status === 409) await invalidateAll();
        return response;
      },
      copy.removed,
      copy.wishlist(name),
    );
    const repost = commands.toggle(
      "repost",
      actions.reposted,
      (id, on) => mark(slug, "repost", id, on),
      pickGamePageWords(words.locale).unreposted,
    );
    const loadHelp = () => import("../../../features/gethelp/gethelp.browser.ts");
    let card = $state<ReturnType<typeof loadHelp>>();
    let signing = $state(false);
    let opened = $state<string>();
    function help() {
      if (!signedIn) {
        signing = true;
        return;
      }
      const thread = opened ?? data.openHelpThreadId;
      if (thread) visit("/inbox/help/" + thread);
      else card = loadHelp();
    }
    return {
      commands,
      follow,
      bell,
      wish,
      repost,
      help,
      get signing() {
        return signing;
      },
      dismiss: () => (signing = false),
      get card() {
        return card;
      },
      close: () => (card = undefined),
      sent: (id: string) => (opened = id),
    };
  }
  const loadSend = () => import("../../../features/sends/sends.browser.ts");
  let sharing = $state<ReturnType<typeof loadSend>>();
  let now = $derived(start);
  $effect(() => {
    const server = start;
    const { game, soon, actions } = untrack(() => data);
    if (game.state !== "ready" || !game.released) return;
    const deadline = game.released.getTime() + (soon ? 0 : 7 * 86400000);
    if (deadline <= server.getTime() || (!soon && !actions?.wishlisted)) return;
    const read = Date.now();
    let stop: (() => void) | undefined,
      left = false;
    async function count() {
      const untilOut = await loadUntilOut().catch(() => undefined);
      if (left || stop) return;
      // Without a connection the day still shows. It is counted once there is one.
      if (!untilOut) return window.addEventListener("online", count, { once: true });
      stop = untilOut({
        deadline: new Date(deadline),
        server,
        read,
        tell: current => (now = current),
        out: soon ? () => void invalidateAll() : undefined,
      });
    }
    void count();
    return () => {
      left = true;
      window.removeEventListener("online", count);
      stop?.();
    };
  });
  // Asked signed out, and once they were signed in there was nothing left to ask for.
  $effect(() => {
    if (data.game.state === "ready" && !data.parts.notes) forgetPress("playtest", "/g/" + page.params.slug);
  });
  let editor = $state<{ confirmLeave(): boolean }>();
  let preparing = $state<Promise<boolean>>();
  // Set once the clip is being written into the history, which a new goto would lose to.
  let writing: Promise<boolean> | undefined;
  let written = false;
  function cancelPreparation() {
    preparing = undefined;
  }
  onDestroy(cancelPreparation);
  beforeNavigate(event => {
    if (editor?.confirmLeave()) event.cancel();
    else if (!event.shallow || event.to?.url.pathname !== page.url.pathname) cancelPreparation();
  });
  function closeEditor() {
    void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true, invalidateAll: true });
  }
  const navigation = $derived(page.state);
  const revealed = $derived(!preparing && !!navigation.revealed);
  // Asks for what isn't in their language yet, if they read another one than English.
  let translated = $state(false);
  $effect(() => data.translated?.ask(page.params.slug!, data.translate, () => (translated = true)));
  $effect(() => {
    // Read again with the clip on screen, the feed would begin anew. It waits until they are back on this page.
    if (!translated || revealed || preparing) return;
    translated = false;
    void invalidate("game:words", true);
  });
  let feed: FeedScreen | undefined = $state();
  export const snapshot = {
    capture: () => (revealed ? feed?.capture() : undefined),
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => {
      if (saved) feed?.restore(saved);
    },
  };
  function dismissResult() {
    void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true });
  }
  /** What brought them to this page, for Play to hand on. */
  let by = $state<string | null>(null);
  async function visit(path: string, options?: Parameters<Go>[1]) {
    frame.onTheWay(path);
    // The next page's address first, so a press never waits behind the history while that is still on its way.
    await match(new URL(path, page.url.href)).catch(() => null);
    if (writing && writing === preparing) await writing;
    // Not begun yet, it isn't now: written between this and the next page, the clip alone would be under it, and Back would skip this page.
    else cancelPreparation();
    // All destinations are local game, account, feed or search addresses.
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    await goto(path, options ?? (path.startsWith("/play/") ? { state: { playFrom: "grown" } } : {}));
  }
  async function back() {
    // Even a shallow goto can wait for the server to resolve the shared address.
    // It gives no when a press is leaving. Until that one lands, this newer Back wins.
    if (preparing && !(await preparing) && !preparing) return;
    if (navigation.fromClip || navigation.shared) history.back();
    else void goto(resolve("/feed"));
  }
  /**
   * Whether the clip is under this page already. Kit starts a page that is loaded again with no state, but the history still has what it
   * wrote before. `revealed` is the clip's own place: loaded again there, or before the next was written, this page still has to go on top.
   */
  function preparedBefore() {
    const kept: unknown = history.state?.["sveltekit:metadata"]?.state;
    return typeof kept === "string" && /"(?:shared|fromClip)"/.test(kept);
  }
  // A direct link has no feed history entry. Put the revealed clip immediately below it.
  afterNavigate(({ shallow, from, type }) => {
    written = shallow;
    if (shallow) return;
    // Asking the server again later would only say that they were here.
    if (from?.url.pathname !== page.url.pathname) by = data.by;
    preparing = undefined;
    if (!data.first || navigation.fromClip || navigation.shared || navigation.revealed) return;
    // Another clip under it would take one more Back each time.
    if (type === "enter" && preparedBefore()) return;
    const path = resolve("/g/[slug]", { slug: page.params.slug! });
    // Kit skips beforeNavigate during an active navigation. It reads state after
    // resolving the route, just before a shallow goto can take over navigation.
    function prepare(state: typeof page.state, replace = false) {
      return goto(path, {
        shallow: true,
        replace,
        get state() {
          if (preparing !== pending) throw new Error("Game navigation cancelled");
          writing = pending;
          written = false;
          return state;
        },
      });
    }
    const pending: Promise<boolean> = match(path)
      .then(async matched => {
        if (!matched || preparing !== pending) return;
        await prepare({ revealed: true }, true);
        // Kit says when it is written, unless a press overtook it: leave the way to that press, and this page on screen.
        if (!written) return "leaving";
        if (preparing === pending) await prepare({ shared: true });
      })
      .catch(() => undefined)
      .then(leaving => {
        // Back can still use Fresh after a failed lookup, unless we left the game.
        if (leaving || preparing !== pending) return false;
        preparing = undefined;
        return true;
      });
    preparing = pending;
  });
  $effect(() => {
    if (!data.result) return;
    if (data.result !== "waiting") {
      // A reload or a copied link must never replay a verification result.
      void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true, shallow: true });
      return;
    }
    const timer = setInterval(() => void invalidateAll(), 3000);
    return () => clearInterval(timer);
  });
</script>

{#if data.game.state === "ready"}
  {@const { name, maker, slug, line, about, age, media } = data.game}
  {@const poster = age === "age_18" ? undefined : media.find(one => one.poster)?.poster}
  {@const video = age === "age_18" ? undefined : media.find(one => one.kind === "video")}
  <!-- A picture from a game for adults never goes into a chat, where anybody may see it. -->
  <PageHead
    title={name}
    description={line || about || words.feed.message(name)}
    path="/g/{slug}"
    image={poster}
    alt={age === "age_18" ? undefined : `${name}, ${maker}`}
    clip={video?.folder && video.ladder?.length
      ? video.folder + (video.ladder.findLast(size => size <= 720) ?? video.ladder[0]) + ".mp4"
      : video?.src}
    facts={gameFacts({ name, slug, maker, line: line || about || name, poster })}
  />
{/if}
{#snippet store()}<data.parts.store go={visit} />{/snippet}
{#snippet reviews()}<data.parts.reviews go={visit} />{/snippet}
{#snippet talks()}<data.parts.talks go={visit} />{/snippet}
{#if data.editor && data.game.state === "ready"}
  {#key data.game.slug}
    {#await loadThemeEditor() then ThemeEditor}
      <ThemeEditor bind:this={editor} game={data.game} editor={data.editor} onclose={closeEditor} soon={data.soon} />
    {/await}
  {/key}
{:else}
  {#if data.first}
    <div hidden={!revealed} inert={!revealed}>
      {#key data.first}<FeedScreen
          bind:this={feed}
          data={{ first: data.first, unseenLabel: data.unseenLabel }}
          tab="fresh"
          covered={!revealed}
        />{/key}
    </div>
  {/if}
  {#if !revealed || !data.first}
    {#key data.game.state === "ready" ? data.game.slug : data.game.state}
      <GamePageScreen
        game={data.translated?.asAsked(data.game) ?? data.game}
        note={data.translated?.note}
        store={data.parts.store ? store : undefined}
        reviews={data.parts.reviews ? reviews : undefined}
        reviewWords={data.parts.pickReviews?.(words.locale)}
        talks={data.parts.talks ? talks : undefined}
        Achievements={data.parts.achievements ?? undefined}
        {by}
        result={data.result}
        ondismiss={dismissResult}
        onback={back}
        {visit}
        {now}
        own={data.actions?.own}
        handle={data.actions?.handle}
        staff={data.staff}
        asking={actions?.commands.asking || !!actions?.card || actions?.signing}
        following={actions?.follow?.on}
        followState={actions?.follow?.phase}
        onfollow={actions?.follow?.tap}
        updates={actions?.bell?.on}
        updatesState={actions?.bell?.phase}
        onupdates={actions?.bell?.tap}
        wishlisted={actions?.wish.on}
        wishlistState={actions?.wish.phase}
        onwishlist={actions?.wish.tap}
        reposted={actions?.repost.on}
        repostState={actions?.repost.phase}
        onrepost={actions?.repost.tap}
        onshare={() => (sharing = loadSend())}
        badge={look?.badge}
        picked={look?.action === "play"}
        soon={data.soon}
      >
        {#snippet help()}
          {#if data.game.state === "ready" && actions && !data.actions?.own && (!data.noHelp || data.openHelpThreadId)}
            {@const game = data.game}
            {@const controls = actions}
            <Button variant="quiet" onclick={controls.help}>{pickGamePageWords(words.locale).help(game.maker)}</Button>
            {#if controls.signing}
              {@const next = "?next=" + encodeURIComponent("/g/" + game.slug)}
              <SignInAskCard
                open
                onclose={controls.dismiss}
                onsignin={() => visit("/sign-in" + next)}
                onmake={() => visit("/sign-up" + next)}
              />
            {:else if controls.card}
              {#await controls.card then { HelpCard }}
                <HelpCard
                  maker={game.maker}
                  slug={game.slug}
                  aiChecks={data.aiChecksHelp}
                  onclose={controls.close}
                  onsent={controls.sent}
                  onthread={id => visit("/inbox/help/" + id)}
                />
              {:catch}
                <Card open look="solid" title={words.list.didntLoad} onclose={controls.close}>
                  <Button onclick={controls.help}>{words.common.tryAgain}</Button>
                </Card>
              {/await}
            {/if}
          {/if}
        {/snippet}
        {#snippet feedback()}{#if actions}<PageFeedback commands={actions.commands} />{/if}{/snippet}
        {#snippet fansSlot()}
          {#if fans}
            {@const tile = fans}
            {#await loadFanTile() then FanTile}
              <div class="fans">
                <FanTile
                  fans={tile}
                  {visit}
                  languages={data.languages}
                  poster={data.game.state === "ready" ? data.game.media[0]?.poster : undefined}
                />
              </div>
            {:catch}<!-- The rest of the page stays usable. -->{/await}
          {/if}
        {/snippet}
        {#snippet sendCard(onclose, onsignin)}
          {#if sharing && data.game.state === "ready"}
            {@const game = data.game}
            {@const link = page.url.origin + "/g/" + game.slug}
            {#await sharing then { SendCard }}
              <SendCard
                game={game.slug}
                name={game.name}
                signedIn={game.signedIn}
                {link}
                {onclose}
                {onsignin}
                onway={key => shareVia(key, words.feed.message(game.name), link)}
              />
            {:catch}
              <Card open look="solid" title={words.list.didntLoad} {onclose}>
                <Button onclick={() => (sharing = loadSend())}>{words.common.tryAgain}</Button>
              </Card>
            {/await}
          {/if}
        {/snippet}
        {#snippet notes(onplay)}
          {#if look && data.parts.notes && data.game.state === "ready"}
            <data.parts.notes bind:look game={data.game} soon={data.soon} {tried} onseen={readTry} {onplay} {visit} />
          {/if}
        {/snippet}
      </GamePageScreen>
    {/key}
  {/if}
{/if}
