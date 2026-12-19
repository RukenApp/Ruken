<script lang="ts">
  import { afterNavigate, beforeNavigate, goto, invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { FeedScreen, shareVia } from "../../../features/feed/feed.browser.ts";
  import { PlaytestNotes } from "../../../features/playtest/playtest.browser.ts";
  import { GamePageScreen, loadThemeEditor } from "../../../features/games/games.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let look = $derived(data.look);
  let editor = $state<{ confirmLeave(): boolean }>();
  beforeNavigate(event => {
    if (editor?.confirmLeave()) event.cancel();
  });
  function closeEditor() {
    void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { replace: true, invalidateAll: true });
  }
  let preparing = $state(false);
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
  function back() {
    if (navigation.fromClip || navigation.shared) history.back();
    else void goto(resolve("/feed"));
  }
  // A direct link has no feed history entry. Put the revealed clip immediately below it.
  afterNavigate(({ shallow }) => {
    if (shallow) return;
    if (!data.first || navigation.fromClip || navigation.shared || navigation.revealed) return;
    preparing = true;
    void goto(resolve("/g/[slug]", { slug: page.params.slug! }), { shallow: true, replace: true, state: { revealed: true } })
      .then(() => goto(resolve("/g/[slug]", { slug: page.params.slug! }), { shallow: true, state: { shared: true } }))
      .finally(() => { preparing = false; });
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
    {#key data.first}<FeedScreen bind:this={feed} data={{ first: data.first }} tab="fresh" covered={!revealed} />{/key}
  </div>
{/if}
{#if !revealed || !data.first}
  {#key data.game.state === "ready" ? data.game.slug : data.game.state}
    <GamePageScreen game={data.game} result={data.result} origin={page.url.origin} ondismiss={dismissResult} onback={back} {visit} onway={shareVia}
      badge={look?.badge} picked={look?.action === "play"} soon={data.soon}>
      {#snippet notes(onplay)}
        {#if look && data.game.state === "ready"}
          <PlaytestNotes bind:look game={data.game} soon={data.soon} {onplay} {visit} />
        {/if}
      {/snippet}
    </GamePageScreen>
  {/key}
{/if}
{/if}
