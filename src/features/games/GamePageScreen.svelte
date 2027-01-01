<!-- Xbox Game Pass bento page and solid inner pages (game.html). -->
<script lang="ts">
  import { getContext, tick, type Snippet } from "svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PageMenu from "../shell/PageMenu.svelte";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import PageColours from "../../lib/ui/PageColours.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import TopRow from "../../lib/ui/TopRow.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import GameTop, { type GameControls } from "./GameTop.svelte";
  import LazyGrownUpGate from "./LazyGrownUpGate.svelte";
  import LazyCard from "./LazyCard.svelte";
  import { loadVersionPick } from "./load-gate.ts";
  import type AchievementsList from "./AchievementsList.svelte";
  import TranslatedNote from "./TranslatedNote.svelte";
  import UpdatesList from "./UpdatesList.svelte";
  import Later from "../../lib/ui/Later.svelte";
  import type { ReportPreview } from "./GameReport.svelte";
  import { pickGamePageWords } from "../../lib/words/gamepage/index.ts";
  import GoodToKnow from "./GoodToKnow.svelte";
  import type { GameScreen, Gate } from "./page.ts";
  import { playAddress } from "../../lib/play-address.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    game,
    initialReport,
    editing = false,
    notes,
    badge,
    soon,
    picked,
    inner,
    onback,
    visit,
    by,
    result,
    ondismiss,
    sendCard,
    help,
    reviews,
    store,
    talks,
    Achievements,
    fansSlot,
    feedback,
    onshare,
    asking,
    ...controls
  }: GameControls & {
    fansSlot?: Snippet;
    help?: Snippet;
    sendCard?: Snippet<[() => void, () => void]>;
    reviews?: Snippet;
    store?: Snippet;
    talks?: Snippet;
    /** The list, from whoever shows one. Its script stays away from a page that doesn't. */
    Achievements?: typeof AchievementsList;
    feedback?: Snippet;
    asking?: boolean;
    initialReport?: ReportPreview;
    editing?: boolean;
    notes?: Snippet<[() => void]>;
    badge?: boolean;
    soon?: boolean;
    picked?: boolean;
    game: GameScreen;
    inner?: "updates" | "achievements" | "store";
    onback?: () => void;
    visit?: (path: string) => void;
    /** What brought them to this page, which goes on to Play. */
    by?: string | null;
    result?: Gate;
    ondismiss?: () => void;
  } = $props();
  const words = getWords(),
    w = words.gamePage;
  const frame = getContext<FrameContext | undefined>(FRAME);
  let gate = $state<Gate>();
  $effect(() => {
    // Without a provider result, Play controls the gate locally.
    if (result) gate = result;
  });
  const reportWords = pickGamePageWords(words.locale).gameReport;
  // svelte-ignore state_referenced_locally
  let reporting = $state(!!initialReport);
  // The report's code comes with its press. The page stays live until then, so the card still finds the button to give the focus back to.
  let reportHere = $state(false);
  const loadReport = () =>
    import("./GameReport.svelte").then(file => {
      reportHere = true;
      return file;
    });
  let language = $state(false);
  let aboutOriginal = $state(false);
  let picking = $state(false),
    version = $state<string | null>(null);
  let share = $state(false),
    ask = $state(""),
    moving = $state(false);
  const offline = $derived(game.state === "offline" || (frame && frame.now !== "on"));
  const path = $derived(game.state === "ready" ? "/g/" + game.slug : "");
  const shown = $derived(offline ? "offline" : gate ? "adult-gate" : game.state);
  let top: GameTop | undefined = $state();
  const start = $derived(game.state === "ready" ? playAddress(game.slug, { by, version }) : "");
  /** With more than one version open to them, Play asks which first. */
  function press() {
    version = null;
    if (game.state === "ready" && game.versions.length) picking = true;
    else void play();
  }
  function choose(code: string | null) {
    picking = false;
    version = code;
    void play();
  }
  async function play(verified = false) {
    if (game.state !== "ready") return;
    if (!game.signedIn) ask = start;
    else if (game.needsCheck && !verified) gate = "start";
    else {
      if (moving) return;
      gate = undefined;
      moving = true;
      await tick();
      await top?.grow();
      moving = false;
      visit?.(start);
    }
  }
  function shouldRestoreFocus() {
    const { way, pad } = document.documentElement.dataset;
    return way === "keys" || pad === "on";
  }
  function close() {
    if (gate && result) ondismiss?.();
    gate = undefined;
    ask = "";
    share = picking = false;
    if (shouldRestoreFocus())
      void tick().then(() => {
        if (document.querySelector("dialog[open]")) {
          giveFocus(viewerOpener, { preventScroll: true });
          return;
        }
        giveFocus(
          document.querySelector<HTMLElement>("[data-game-page] .actions " + (restoreShare ? "[data-share]" : ".play")),
        );
      });
  }
  let restoreShare = false;
  let viewerOpener: HTMLElement | undefined;
  function openShare() {
    viewerOpener =
      document.activeElement instanceof HTMLElement && document.activeElement.closest("dialog[open]")
        ? document.activeElement
        : undefined;
    onshare?.();
    restoreShare = share = true;
  }
  function back(event: KeyboardEvent) {
    if (!editing && event.key === "Escape" && !document.querySelector("dialog[open]")) onback?.();
  }
</script>

<svelte:window onkeydown={back} />
<PageColours look={game.state === "ready" ? game.look : null}>
  <div
    class="screen rk-solid"
    data-themed={game.state === "ready" && !!game.look && game.look.main === game.look.text}
    data-game-page={shown}
    data-state={shown}
  >
    {#if !editing}
      <PageMenu />
      <div class="top-wrap" inert={reporting && reportHere}>
        <TopRow
          title={inner && game.state === "ready" ? game.name : ""}
          {onback}
          signedOut={game.state === "ready" && !game.signedIn}
          onsignin={() => visit?.("/sign-in?next=" + encodeURIComponent(path + (inner ? "/" + inner : "")))}
          onlanguage={() => (language = true)}
        >
          {#snippet buttons()}
            <IconButton data-in-menu="" icon="search" label={words.common.search} onclick={() => visit?.("/search")} />
          {/snippet}
        </TopRow>
      </div>
    {/if}
    {#if language}<LanguagePicker bind:open={language} />{/if}
    {#if offline}
      <div class="center">
        <NoConnectionCard now={frame?.now === "on" ? "off" : frame?.now} onretry={() => frame?.retry()} />
      </div>
    {:else if game.state === "missing"}
      <main class="whole">
        <MessagePage
          icon="search"
          title={w.missing}
          line={w.missingLine}
          action={w.find}
          onaction={() => visit?.("/search")}
        />
      </main>
    {:else if game.state === "gone"}
      <main class="whole">
        <MessagePage
          icon="flag"
          title={w.gone(game.name, game.removed)}
          line={w.taken(game.maker, game.removed)}
          action={words.feed.back}
          onaction={() => visit?.("/feed")}
        />
      </main>
    {:else if game.state === "ready"}
      {#if inner}
        <main class="inner">
          {#if inner === "store"}{@render store?.()}
          {:else}
            <Tile title={w[inner]} more={w.back} onmore={onback}>
              {#if inner === "updates"}<UpdatesList {game} />{:else if Achievements}<Achievements {game} />{/if}
            </Tile>
          {/if}
        </main>
      {:else}
        <main class="bento" inert={reporting && reportHere}>
          {#if game.banner}<img class="banner" src={game.banner} alt="" />{/if}
          <div class="columns hero">
            <GameTop
              {...controls}
              bind:this={top}
              {notes}
              {badge}
              {soon}
              {picked}
              {game}
              {moving}
              paused={!!asking || reporting || editing || !!gate || share || picking || !!ask || language}
              onplay={() => {
                restoreShare = false;
                press();
              }}
              onshare={openShare}
              onedit={() => visit?.("/make/" + game.slug)}
              ontag={tag => visit?.("/search?q=" + encodeURIComponent(tag))}
            />
            <div class="column">
              <Tile title={w.about}>
                {#if game.aboutWas && aboutOriginal}<p lang="en" dir="auto">{game.aboutWas}</p>
                {:else}<p lang={game.aboutIn} dir={game.aboutIn ? "auto" : undefined}>{game.about}</p>{/if}
                {#if game.aboutWas}<TranslatedNote bind:original={aboutOriginal} />{/if}
              </Tile>
              {@render reviews?.()}
              {#if !store}{@render news()}{/if}
            </div>
            <div class="column">
              <Tile title={w.facts} more={reportWords.title} onmore={() => (reporting = true)} actions={help}>
                <GoodToKnow {game} {soon} />
              </Tile>
              {#if !store}{@render talks?.()}{/if}
              {#if Achievements}<Tile
                  title={w.achievements}
                  more={w.allAchievements}
                  onmore={() => visit?.(path + "/achievements")}
                >
                  <Achievements {game} preview />
                </Tile>{/if}
            </div>
          </div>
          <!-- The store goes right across, so what stands under it starts new columns. Without one the page is two whole columns. -->
          {#if store}
            {@render store()}
            <div class="columns">
              <div class="column">{@render news()}</div>
              <div class="column">{@render talks?.()}</div>
            </div>
          {/if}
          {#snippet news()}
            <Tile
              title={w.updates}
              more={game.updates.length ? w.allUpdates : undefined}
              onmore={() => visit?.(path + "/updates")}
            >
              <UpdatesList {game} preview />
            </Tile>
          {/snippet}
          {@render fansSlot?.()}
          {#if game.more.length}
            <Tile title={w.more(game.maker)}>
              <div class="games">
                {#each game.more as tile (tile.slug)}
                  <GameTile name={tile.name} onclick={() => visit?.("/g/" + tile.slug)}>
                    {#snippet picture()}{#if tile.poster}<img src={tile.poster} loading="lazy" alt="" />{/if}{/snippet}
                  </GameTile>
                {/each}
              </div>
            </Tile>
          {/if}
        </main>
        {#if reporting}
          <Later
            open
            load={loadReport}
            {game}
            preview={initialReport}
            onclose={() => (reporting = false)}
            onlanguage={() => (language = true)}
            onsignin={() => visit?.("/sign-in?next=" + encodeURIComponent(path))}
          />
        {/if}
        {@render feedback?.()}
        {#if share}{@render sendCard?.(close, () => {
            share = false;
            ask = path;
          })}{/if}
        {#if picking}
          <LazyCard load={loadVersionPick} title={words.play.play} onclose={close}>
            {#snippet children(VersionPick)}<VersionPick {game} onclose={close} onpick={choose} />{/snippet}
          </LazyCard>
        {/if}
        {#if ask}
          <SignInAskCard
            open
            onclose={close}
            onsignin={() => visit?.("/sign-in?next=" + encodeURIComponent(ask))}
            onmake={() => visit?.("/sign-up?next=" + encodeURIComponent(ask))}
          />
        {/if}
        {#if gate}<LazyGrownUpGate marks={game.marks} initial={gate} onclose={close} onplay={() => play(true)} />{/if}
      {/if}
    {:else}<div class="center"><Spinner /></div>{/if}
  </div>
</PageColours>

<style>
  .top-wrap {
    display: contents;
  }
  .screen {
    background: var(--pg-bg);
    color: var(--pg-text);
    min-height: 100dvh;
    padding-left: var(--menu-beside);
    overflow-wrap: anywhere;
  }
  .screen :global(.toast) {
    top: var(--toast-top);
    bottom: auto;
  }
  @media (orientation: landscape) and (min-width: 43rem) {
    .screen :global(.toast) {
      left: calc(var(--menu-beside) + var(--edge));
      transform: none;
      max-width: 50%;
    }
    /* Keep Undo and Try again directly below Back for directional focus, regardless of message length. */
    :global(html[data-pad="on"]) .screen :global(.toast button) {
      order: -1;
    }
  }
  .banner {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 1;
    max-height: 8.75rem;
    object-fit: cover;
    border-radius: var(--radius-tile);
  }
  [data-themed="true"] {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-card);
    --chalk: var(--pg-text);
    --pay: var(--pg-text);
    --pay-light: var(--pg-text);
    --sage: var(--pg-text);
    --toast-edge: var(--pg-text);
    --coral: var(--pg-text);
    --done: var(--pg-card);
  }
  [data-themed="true"] :global(.button.main),
  [data-themed="true"] :global(.out .copy[data-state="rest"]),
  [data-themed="true"] :global(.pic .badge) {
    color: var(--pg-card);
  }
  [data-themed="true"] :global(:focus-visible) {
    outline-color: var(--pg-text);
  }
  [data-themed="true"] main :global(.gallery .row > button),
  [data-themed="true"] main :global(.gallery .strip .more button),
  [data-themed="true"] > .top-wrap :global(.top button:not(.rk-glass)) {
    background: var(--pg-card);
    color: var(--pg-text);
  }
  .screen main :global(.tile h2) {
    font-weight: var(--pg-title-weight);
  }
  [data-themed="true"] main :global(.tile .more),
  [data-themed="true"] main :global(.heading .button.plain:not([aria-pressed="true"])),
  [data-themed="true"] main :global(.heading .asked .button) {
    color: var(--pg-text);
    background: var(--pg-bg);
  }
  [data-themed="true"] main :global(.heading .play:not(.rk-glass-pay)),
  [data-themed="true"] main :global(.earned b) {
    background: var(--pg-main);
    color: var(--pg-card);
  }
  [data-themed="true"] main :global(.heading .wished .play:not(.rk-glass-pay)) {
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  [data-themed="true"] main :global(.earned > strong) {
    color: var(--pg-text);
  }
  .whole {
    display: contents;
  }
  .center,
  .screen :global(.page) {
    min-height: calc(100dvh - var(--top-row-height));
  }
  .center {
    display: grid;
    place-items: center;
    padding: var(--edge);
  }
  main {
    margin-inline: auto;
    padding: 0 var(--edge) var(--space-7);
    font: var(--weight-text) var(--text-md)/var(--line-text) var(--font-text);
  }
  .inner {
    max-width: var(--reading-width);
  }
  .bento,
  .columns,
  .column,
  .games {
    display: grid;
    gap: var(--space-3);
    align-content: start;
    min-width: 0;
  }
  .bento {
    max-width: var(--game-width);
    grid-template-columns: minmax(0, 1fr);
  }
  .columns {
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    align-items: start;
  }
  .games {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--game-tile)), 1fr));
  }
  p {
    margin: 0;
    white-space: pre-line;
  }
  /* Beside each other, the two sides fill on their own: what the header has over the trailer is a row of its own (the middle one),
     and what stands under the trailer starts there. A shared row would leave a hole under the shorter of the two. */
  @media (orientation: landscape) and (min-width: 43.0625rem) {
    .hero {
      grid-template-rows: auto auto 1fr;
      row-gap: 0;
    }
    .hero > :global(section) {
      margin-bottom: var(--space-3);
    }
    .hero > :global(.gallery) {
      grid-area: 1 / 1;
    }
    .hero > :global(.heading) {
      grid-area: 1 / 2 / span 2;
      align-self: stretch;
    }
    .hero > :global(.full) {
      grid-area: 1 / 1 / auto / -1;
    }
    .hero > .column {
      grid-area: 2 / 1 / span 2;
    }
    .hero > .column + .column {
      grid-area: 3 / 2;
    }
  }
  @media (orientation: portrait), (max-width: 43rem) {
    .columns {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .columns > :global(section) {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    .banner {
      max-height: 5.25rem;
    }
  }
  @media (max-width: 37.5rem) {
    .columns {
      grid-template-columns: minmax(0, 1fr);
    }
    .bento {
      padding-inline: var(--space-3);
    }
    .top-wrap :global(.top) {
      gap: var(--space-1);
      padding-inline: var(--space-2);
    }
  }
</style>
