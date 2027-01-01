<!-- Xbox Game Pass library. -->
<script lang="ts">
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { tick, onMount, untrack } from "svelte";
  import { playedDay, releaseTime } from "./dates.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import Row from "../../lib/ui/Row.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { undo, wishlist as changeWish } from "../actions/actions.browser.ts";
  import PrivateLine from "./PrivateLine.svelte";
  import { saves, visit, words } from "./controls.svelte.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let language = $state(false);

  const w = words(),
    ui = getWords(),
    save = saves();
  type Tab = keyof typeof w.tabs;
  let {
    load,
    played,
    wishlist,
    playtests,
    now,
    initial = "played",
  }: {
    load?: "loading" | "failed";
    now: Date;
    initial?: Tab;
    played: { name: string; slug: string | null; poster: string | null; lastPlayed: Date; seconds: number }[];
    wishlist: { name: string; slug: string; poster: string | null; release: Date | null }[];
    playtests: { name: string; slug: string; poster: string | null; invited: boolean }[];
  } = $props();
  let tab = $state<Tab>(untrack(() => initial));
  let removed = $state<string[]>([]);
  let lastRemoved = $state<{ slug: string; id: string } | null>(null);
  let section: HTMLElement;
  let failedButton = $state<HTMLDivElement>();
  $effect(() => {
    if (save.state === "failed") failedButton?.querySelector("button")?.focus();
  });
  const actions = pickActionWords(ui.locale);
  let statusLine = $state<HTMLDivElement>();
  function remove(slug: string) {
    save.run(
      id => changeWish(slug, id, false),
      id => {
        removed.push(slug);
        lastRemoved = { slug, id };
        void tick().then(() => giveFocus(statusLine?.querySelector("button")));
      },
    );
  }
  function restore({ slug, id }: { slug: string; id: string }) {
    save.run(
      () => undo(id),
      async () => {
        removed = removed.filter(value => value !== slug);
        lastRemoved = null;
        await tick();
        giveFocus(section?.querySelector<HTMLButtonElement>(`[data-slug="${CSS.escape(slug)}"] button[aria-pressed]`));
      },
      "undoing",
    );
  }
  const wishes = $derived(wishlist.filter(game => !removed.includes(game.slug)));
  const empty = $derived(!{ played, wishlist: wishes, playtests }[tab].length);
  const tabs = Object.entries(w.tabs)
    .filter(([value]) => value === "played" || !hides("early"))
    .map(([value, label]) => ({ value, label }));
  let zone = $state("UTC");
  onMount(() => {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  });
  function release(date: Date) {
    const format = (options: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(ui.locale, { ...options, timeZone: zone }).format(date);
    return w.out(format({ day: "numeric" }), format({ month: "long" }), releaseTime(date, ui.locale, zone));
  }
</script>

{#snippet thumb(src: string)}
  <img {src} alt="" />
{/snippet}

{#snippet play(slug: string, name: string)}
  <Button aria-label={w.play(name)} onclick={() => visit("/play/" + slug)}>
    <Icon name="play" size="small" /><span class="play">{ui.play.play}</span>
  </Button>
{/snippet}

<Card open onlanguage={() => (language = true)} look="solid" title={w.library} onclose={() => visit("/me")}>
  <section bind:this={section} data-you="library" data-state={load ?? (empty ? "empty" : "ready")} data-tab={tab}>
    <PrivateLine />
    {#if tabs.length > 1}<Tabs manual {tabs} label={w.library} bind:value={tab} />{/if}
    {#if load === "loading"}
      <Skeleton />
    {:else if load === "failed"}
      <FailedState
        onretry={() => {
          load = "loading";
          location.reload();
        }}
      />
    {:else if empty}
      <EmptyState
        icon="games"
        title={w.empty[tab][0]}
        line={w.empty[tab][1]}
        action={w.find}
        onaction={() => visit("/feed")}
      />
    {:else if tab === "played"}
      {#each played as game (game)}
        <div class="game">
          {#if game.poster}{@render thumb(game.poster)}{:else if !game.slug}
            <span class="gone"><Icon name="games" /></span>
          {/if}
          <Row
            title={game.name}
            line={game.slug
              ? w.history(w.duration(game.seconds), playedDay(game.lastPlayed, now, ui.locale, zone, w))
              : w.gone}
            onclick={game.slug ? () => visit("/g/" + game.slug) : undefined}
          />
          {#if game.slug}{@render play(game.slug, game.name)}{/if}
        </div>
      {/each}
    {:else if tab === "wishlist"}
      {#each wishes as game (game.slug)}
        <div class="game" data-slug={game.slug} data-state={save.state}>
          {#if game.poster}{@render thumb(game.poster)}{/if}
          <Row
            title={game.name}
            line={game.release ? release(game.release) : w.now}
            onclick={() => visit("/g/" + game.slug)}
          />
          {#if !game.release}{@render play(game.slug, game.name)}{/if}
          <Button
            variant="plain"
            aria-pressed="true"
            aria-label={w.remove}
            aria-disabled={save.state === "saving" || save.state === "undoing"}
            onclick={() => remove(game.slug)}
          >
            <Icon name="check" size="small" /><span class="wish">{w.tabs.wishlist}</span>
          </Button>
        </div>
      {/each}
    {:else}
      {#each playtests as game (game.slug)}
        <div class="game">
          {#if game.poster}{@render thumb(game.poster)}{/if}
          <Row title={game.name} line={game.invited ? w.invited : w.asked} onclick={() => visit("/g/" + game.slug)} />
          {#if game.invited}{@render play(game.slug, game.name)}{/if}
        </div>
      {/each}
    {/if}
    {#if tab === "wishlist"}
      {#if save.state === "failed"}
        <div role="alert" bind:this={failedButton}>
          {w.failed}
          <Button variant="link" onclick={save.retry}>{ui.common.tryAgain}</Button>
        </div>
      {:else if lastRemoved}
        <div role="status" bind:this={statusLine}>
          {actions.removed}
          <Button variant="link" state={save.state === "ready" ? "rest" : "busy"} onclick={() => restore(lastRemoved!)}>
            {ui.common.undo}
          </Button>
        </div>
      {/if}
      {#if !load && wishes.some(game => game.release && game.release > now)}
        <footer>{w.wishlistNews}</footer>
      {/if}
    {/if}
  </section>
</Card>
<LanguagePicker solid bind:open={language} />

<style>
  footer {
    padding-bottom: var(--space-3);
    color: var(--sage);
    text-align: center;
    font-size: var(--text-sm);
  }
  section {
    display: grid;
    gap: var(--space-3);
  }
  .game {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    padding: var(--space-2);
    border-radius: var(--radius-box);
    background: var(--felt-raised);
  }
  img,
  .gone {
    width: var(--target);
    aspect-ratio: 4 / 3;
    object-fit: cover;
    border-radius: var(--radius-small);
  }
  .gone {
    display: grid;
    place-items: center;
    background: var(--felt);
    opacity: 0.5;
  }
  .game :global(.row) {
    flex: 1;
    min-width: 0;
    min-height: var(--target);
    padding: 0;
    border: 0;
    background: none;
  }
  section :global(.rk-tab) {
    padding: 0;
  }
  section :global(.rk-tab svg),
  .game :global(.arrow) {
    display: none;
  }
  .game :global(.button) {
    padding: 0 var(--space-2);
    gap: var(--space-1);
    font-size: var(--text-sm);
  }
  .game :global(.title) {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  [data-tab="played"] .game :global(button.row .line) {
    white-space: nowrap;
  }
  .game :global(.words) {
    grid-template-columns: minmax(0, 1fr);
  }
  @media (max-width: 37.5rem) {
    .play {
      display: none;
    }
    .game {
      gap: var(--space-1);
    }
    /* Longer words leave the game's own line no room: the tick alone says it's on the list. */
    .wish:not(:lang(en)) {
      display: none;
    }
    img,
    .gone {
      width: var(--target-small);
    }
    .game :global(.button) {
      min-width: var(--target-small);
      padding: 0 var(--space-1);
    }
    .game :global(.line),
    .game :global(.plain) {
      font-size: var(--text-xs);
    }
  }
</style>
