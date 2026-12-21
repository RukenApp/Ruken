<!-- Linktree, profile.html#maker. The identity and links stay together above the games. -->
<script lang="ts">
  import { getContext, tick, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import PersonTabs from "./PersonTabs.svelte";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import icons from "./library/social-icons.json";
  import PageReportCard from "./PageReport.svelte";
  import type { MakerScreen, PageReport, PersonTab, PersonList } from "./ports.ts";

  type Sheet = "menu" | "ask" | "report" | null;
  let { profile, languages, onhome, onretry, initial = null, phase, existing, following, followState, onfollow, feedback, tab, read }: {
    tab?: PersonTab; read?: (tab: PersonTab, offset: number) => Promise<PersonList>;
    following?: boolean; followState?: "rest" | "saving"; onfollow?: () => void; feedback?: Snippet;
    languages?: readonly string[]; profile: MakerScreen; onhome?: () => void; onretry?: () => void; initial?: Sheet;
    phase?: "rest" | "thanks" | "failed"; existing?: PageReport;
  } = $props();
  const frame = getContext<FrameContext | undefined>(FRAME);
  const words = getWords();
  const copy = $derived(pickProfileWords(languages ?? words.locale));
  const people = $derived(pickPeopleWords(languages ?? words.locale));
  const m = $derived(copy.makerPage);
  // svelte-ignore state_referenced_locally
  let sheet = $state<Sheet>(initial);
  let language = $state(false);
  let actions = $state<HTMLElement>();
  // The pad otherwise skips fixed feedback on its way down to Follow.
  function reachFeedback(event: KeyboardEvent) {
    if (event.key !== "ArrowDown") return;
    const action = actions?.closest("main")?.querySelector<HTMLButtonElement>(".toast button");
    if (action) {
      event.preventDefault();
      action.focus({ focusVisible: true });
    }
  }
  async function close() {
    sheet = null;
    await tick();
    if (document.documentElement.dataset.way !== "pointer") actions?.querySelector("button")?.focus();
  }
</script>

<svelte:head>
  {#if profile.state === "ready" && profile.noindex}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<div data-maker-page data-state={profile.state} data-relation={profile.state === "ready" ? profile.relation : undefined}
  data-privacy={profile.state === "ready" ? profile.privacy : undefined}>
  {#if profile.state === "gone"}
    <div class="pgone">
      <MessagePage icon="search" title={m.gone} line={m.moved} action={m.back} onaction={onhome} />
    </div>
  {:else if profile.state === "loading"}
    <Skeleton shape="tile" />
  {:else if profile.state === "failed"}
    <FailedState title={people.page.failed} line="" {onretry} />
  {:else}
    {@const { details, signedIn, handle } = profile}
    <main class="maker rk-solid" data-themed={!!profile.look} inert={!!sheet}>
      <header>
        <IconButton icon="back" label={words.common.back} onclick={() => frame?.back()} />
        <div bind:this={actions}>
          {#if profile.own}
            <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The editor is mounted by Unit G. -->
            <a class="edit" href="/make/page">{m.edit}</a>
          {:else}
            <IconButton icon="more" label={m.more} onkeydown={reachFeedback} aria-haspopup="dialog" onclick={() => sheet = "menu"} />
          {/if}
        </div>
      </header>
      {#if profile.privacy === "hidden"}
        <Tile title={people.page.private}>
          {#snippet actions()}
            <form method="post" action={resolve("/make/page")}>
              <Button type="submit">{people.page.publish}</Button>
            </form>
          {/snippet}
        </Tile>
      {/if}
      {#if details?.banner}<img class="banner" src={details.banner} alt="" />{/if}
      <div class="identity">
        {#if details}<Face size="big" src={details.photo ?? undefined} name={profile.name} />{/if}
        <h1>{profile.name}</h1>
        <span>@{profile.handle}</span>
        <div class="counts">
          <span><b>{profile.counts.followers}</b> {people.follows.followers}</span>
          <span><b>{profile.counts.following}</b> {people.follows.following}</span>
          <span><b>{profile.counts.reviews}</b> {people.page.reviews}</span>
        </div>
        {#if details?.oneLine}<p>{details.oneLine}</p>{/if}
      </div>
      {#if !profile.own}
        <FollowButton {following} state={followState} onclick={onfollow} />
      {/if}
      {@render feedback?.()}
      {#if profile.privacy === "friends"}<p>{people.page.friends}</p>{/if}
      {#each profile.sections as section, index (section)}
        {#if section === "links"}
          {#if details?.links.length}
            <nav class="links" aria-label={m.links}>
              {#each details.links as link (link.id)}
                <a href={resolve("/out/[link]", { link: link.id })} data-sveltekit-reload>
                  <b>{link.title}</b>
                  {#if link.gameOn}<small>{m.gameOn(link.gameOn)}</small>{/if}
                </a>
              {/each}
            </nav>
          {/if}
          {#if details?.social.length}
            <nav class="social" aria-label={m.elsewhere}>
              {#each details.social as link (link.id)}
                <a href={resolve("/out/[link]", { link: link.id })} data-sveltekit-reload aria-label={link.title}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d={icons[link.site]} /></svg>
                </a>
              {/each}
            </nav>
          {/if}
        {:else if section === "games" && profile.games.length}
          <section aria-label={m.games} class="games">
            {#each profile.games as game (game.slug)}
              <GameTile shape="tall" name={game.name} href={resolve("/g/[slug]", { slug: game.slug })}>
                {#snippet picture()}{#if game.poster}<img src={game.poster} alt="" loading="lazy" />{/if}{/snippet}
              </GameTile>
            {/each}
          </section>
        {:else if profile.privacy !== "friends" && (section === "reposts" || section === "reviews")}
          {@const previous = profile.sections[index - 1]}
          {@const next = profile.sections[index + 1]}
          {#if previous !== "reposts" && previous !== "reviews"}
            <PersonTabs {handle} name={profile.name} copy={people.page} initial={tab} {read}
              tabs={next === "reposts" || next === "reviews" ? [section, next] : [section]} />
          {/if}
        {/if}
      {/each}
    </main>
    {#if sheet === "menu"}
      <Card open title={profile.name} look="solid" onclose={close} onlanguage={() => language = true}>
        <div id="pmenu" data-state="open">
          <Button variant="plain" wide onclick={() => sheet = signedIn ? "report" : "ask"}>
            <Icon name="flag" />{copy.pageReport.title}
          </Button>
        </div>
      </Card>
    {:else if sheet === "report"}
      <PageReportCard {profile} {languages} initial={phase} {existing} onclose={close} onlanguage={() => language = true} />
    {:else if sheet === "ask"}
      <SignInAskCard open onclose={close} onsignin={() => location.assign("/sign-in?next=/@" + handle)}
        onmake={() => location.assign("/sign-up?next=/@" + handle)} />
    {/if}
    {#if language}<LanguagePicker bind:open={language} solid />{/if}
  {/if}
</div>

<style>
  .maker { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; justify-items: center; gap: var(--space-5); min-height: 100dvh; padding: var(--space-4) var(--edge) var(--space-7); background: var(--pg-bg); color: var(--pg-text); overflow-wrap: anywhere; }
  header { width: min(100%, var(--reading-width)); display: flex; align-items: center; justify-content: space-between; }
  header :global(button.round:not(.rk-glass)), .links a { background: var(--pg-card); color: var(--pg-text); }
  [data-themed="true"] :global(:focus-visible) { outline-color: var(--pg-text); }
  #pmenu :global(.plain) { justify-content: flex-start; }
  .maker :global(.toast) { top: var(--toast-top); bottom: auto; }
  @media (orientation: landscape) and (min-width: 43rem) {
    .maker :global(.toast) { left: auto; right: var(--edge); transform: none; max-width: 50%; }
  }
  .maker :global(.follow) { min-height: var(--target); justify-content: center; min-width: min(100%, var(--game-tile)); color: var(--pg-text); }
  .maker :global(.follow.on) { background: var(--pg-text); color: var(--pg-bg); box-shadow: none; }
  [data-themed="true"] {
    --felt: var(--pg-bg); --felt-raised: var(--pg-card); --felt-deep: var(--pg-card);
    --chalk: var(--pg-text); --pay: var(--pg-text); --pay-light: var(--pg-text); --sage: var(--pg-text);
    --coral: var(--pg-text); --toast-edge: var(--pg-text);
  }
  [data-themed="true"] :global(.button.main) { color: var(--pg-card); }
  .counts { display: flex; gap: var(--space-4); flex-wrap: wrap; justify-content: center; text-transform: lowercase; }
  .counts b { display: block; color: var(--pg-text); font-size: var(--text-lg); }
  .banner { width: min(100%, var(--reading-width)); aspect-ratio: 3; object-fit: cover; border-radius: var(--radius-box); }
  .banner + .identity { margin-top: calc(-1 * var(--face) - var(--space-5)); position: relative; }
  .identity { display: grid; justify-items: center; text-align: center; gap: var(--space-2); max-width: var(--card-width-tablet); }
  h1 { margin: 0; font: var(--pg-title-weight) var(--title-lg) / var(--line-tight) var(--pg-font); }
  .identity span, small { color: var(--pg-soft); font-size: var(--text-sm); }
  p { margin: var(--space-1) 0 0; font-size: var(--text-lg); }
  a { display: grid; place-content: center; color: inherit; text-decoration: none; min-height: var(--target); text-align: center; border-radius: var(--radius-button); }
  .edit { padding-inline: var(--space-5); background: var(--pg-main); color: var(--pg-text); font-weight: var(--weight-strong); }
  [data-themed="true"] .edit { color: var(--pg-bg); }
  .links { display: grid; width: min(100%, var(--card-width-tablet)); gap: var(--space-3); }
  .links a { gap: var(--space-1); padding: var(--space-3) var(--space-4); }
  .social { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); }
  .social a { width: var(--target); color: var(--pg-accent); }
  svg { width: var(--icon); }
  .games {
    --gap: var(--space-4);
    width: min(100%, var(--reading-width)); display: grid; gap: var(--gap); justify-content: center;
    grid-template-columns: repeat(auto-fit, min(var(--game-tile), (100% - var(--gap)) / 2));
  }
  .games :global(a.game) { color: var(--pg-text); }
  .pgone :global(section.page) { min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear, var(--space-5))); }
  @media (max-width: 37.5rem) {
    .maker { gap: var(--space-4); }
    h1 { font-size: var(--title-md); }
    .games { --gap: var(--space-3); }
  }
</style>
