<script lang="ts">
  import { afterNavigate, beforeNavigate, goto, invalidateAll } from "$app/navigation";
  import { onDestroy } from "svelte";
  import { match, resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FeedScreen, shareVia } from "../../../features/feed/feed.browser.ts";
  import { PlaytestNotes } from "../../../features/playtest/playtest.browser.ts";
  import { GamePageScreen, loadThemeEditor } from "../../../features/games/games.browser.ts";
  import { followGame, followMaker, mark, wishlist } from "../../../features/actions/actions.browser.ts";
  import Card from "../../../lib/ui/Card.svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickActionWords } from "../../../lib/words/actions/index.ts";
  import { pickGamePageWords } from "../../../lib/words/gamepage/index.ts";
  import PageFeedback from "../../PageFeedback.svelte";
  import { pageCommands } from "../../page-actions.svelte.ts";
  import ReviewsSlot from "./ReviewsSlot.svelte";
  import TalksSlot from "./TalksSlot.svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let look = $derived(data.look);
  const words = getWords();
  const copy = pickActionWords(words.locale);
  const actions = $derived.by(() => {
    const { game, actions } = data;
    if (game.state !== "ready" || !actions) return;
    const { name, slug, signedIn, maker } = game;
    const { handle, own } = actions;
    const commands = pageCommands("/g/" + slug, signedIn, copy.failed);
    const follow = handle && !own ? commands.toggle("follow", actions.following,
      (id, on) => followMaker(handle, id, on), copy.unfollowed(maker)) : undefined;
    const bell = !own ? commands.toggle("updates", actions.updates,
      (id, on) => followGame(slug, id, on), copy.stopped(name), copy.updates(name)) : undefined;
    const wish = commands.toggle("wishlist", actions.wishlisted,
      (id, on) => wishlist(slug, id, on), copy.removed, copy.wishlist(name));
    const repost = commands.toggle("repost", actions.reposted,
      (id, on) => mark(slug, "repost", id, on), pickGamePageWords(words.locale).unreposted);
    return { commands, follow, bell, wish, repost };
  });
  const loadSend = () => import("../../../features/sends/sends.browser.ts");
  let sharing = $state<ReturnType<typeof loadSend>>();
  let now = $derived(data.now);
  $effect(() => {
    const { game, soon, now: start } = data;
    if (game.state !== "ready" || !game.released) return;
    const deadline = game.released.getTime() + (soon ? 0 : 7 * 86400000);
    if (deadline <= start.getTime() || (!soon && !data.actions?.wishlisted)) return;
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      const current = new Date(Date.now());
      now = current;
      const left = deadline - current.getTime();
      if (left > 0) timer = setTimeout(update, left % 60000 || 60000);
      else if (soon) void invalidateAll();
    }
    update();
    return () => clearTimeout(timer);
  });
  let editor = $state<{ confirmLeave(): boolean }>();
  let preparing = $state<Promise<boolean>>();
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
  let feed: FeedScreen | undefined = $state();
  export const snapshot = {
    capture: () => revealed ? feed?.capture() : undefined,
    restore: (saved?: ReturnType<FeedScreen["capture"]>) => {
      if (saved) feed?.restore(saved);
    },
  };
  function dismissResult() {
    void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true });
  }
  function visit(path: string) {
    // All destinations are local game, account, feed or search addresses.
    // eslint-disable-next-line svelte/no-navigation-without-resolve
    void goto(path, path.startsWith("/play/") ? { state: { playFrom: "grown" } } : {});
  }
  async function back() {
    // Even a shallow goto can wait for the server to resolve the shared address.
    if (preparing && !(await preparing)) return;
    if (navigation.fromClip || navigation.shared) history.back();
    else void goto(resolve("/feed"));
  }
  // A direct link has no feed history entry. Put the revealed clip immediately below it.
  afterNavigate(({ shallow }) => {
    if (shallow) return;
    if (!data.first || navigation.fromClip || navigation.shared || navigation.revealed) return;
    const path = resolve("/g/[slug]", { slug: page.params.slug! });
    // Kit skips beforeNavigate during an active navigation. It reads state after
    // resolving the route, just before a shallow goto can take over navigation.
    function prepare(state: typeof page.state, replace = false) {
      return goto(path, {
        shallow: true, replace,
        get state() {
          if (preparing !== pending) throw new Error("Game navigation cancelled");
          return state;
        },
      });
    }
    const pending: Promise<boolean> = match(path).then(async matched => {
      if (!matched || preparing !== pending) return;
      await prepare({ revealed: true }, true);
      if (preparing === pending) await prepare({ shared: true });
    }).catch(() => false).then(() => {
      // Back can still use Fresh after a failed lookup, unless we left the game.
      if (preparing !== pending) return false;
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
{#if data.editor && data.game.state === "ready"}
  {#key data.game.slug}
    {#await loadThemeEditor() then ThemeEditor}
      <ThemeEditor bind:this={editor} game={data.game} editor={data.editor} onclose={closeEditor} soon={data.soon} />
    {/await}
  {/key}
{:else}
{#if data.first}
  <div hidden={!revealed} inert={!revealed}>
    {#key data.first}<FeedScreen bind:this={feed} data={{ first: data.first, unseenLabel: data.unseenLabel }} tab="fresh" covered={!revealed} />{/key}
  </div>
{/if}
{#if !revealed || !data.first}
  {#key data.game.state === "ready" ? data.game.slug : data.game.state}
    <GamePageScreen game={data.game} result={data.result} ondismiss={dismissResult} onback={back} {visit}
      {now} own={data.actions?.own} handle={data.actions?.handle} staff={data.staff} asking={actions?.commands.asking}
      following={actions?.follow?.on} followState={actions?.follow?.phase} onfollow={actions?.follow?.tap}
      updates={actions?.bell?.on} updatesState={actions?.bell?.phase} onupdates={actions?.bell?.tap}
      wishlisted={actions?.wish.on} wishlistState={actions?.wish.phase} onwishlist={actions?.wish.tap}
      reposted={actions?.repost.on} repostState={actions?.repost.phase} onrepost={actions?.repost.tap}
      onshare={() => sharing = loadSend()}
      badge={look?.badge} picked={look?.action === "play"} soon={data.soon}>
      {#snippet feedback()}{#if actions}<PageFeedback commands={actions.commands} />{/if}{/snippet}
      {#snippet reviews()}<ReviewsSlot />{/snippet}
      {#snippet talks()}<TalksSlot />{/snippet}
      {#snippet sendCard(onclose, onsignin)}
        {#if sharing && data.game.state === "ready"}
          {@const game = data.game}
          {@const link = page.url.origin + "/g/" + game.slug}
          {#await sharing then { SendCard }}
            <SendCard game={game.slug} name={game.name} signedIn={game.signedIn} {link} {onclose} {onsignin}
              onway={key => shareVia(key, words.feed.message(game.name), link)} />
          {:catch}
            <Card open look="solid" title={words.list.didntLoad} {onclose}>
              <Button onclick={() => sharing = loadSend()}>{words.common.tryAgain}</Button>
            </Card>
          {/await}
        {/if}
      {/snippet}
      {#snippet notes(onplay)}
        {#if look && data.game.state === "ready"}
          <PlaytestNotes bind:look game={data.game} soon={data.soon} {onplay} {visit} />
        {/if}
      {/snippet}
    </GamePageScreen>
  {/key}
{/if}
{/if}
