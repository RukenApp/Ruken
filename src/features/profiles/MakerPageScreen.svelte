<!-- Linktree, profile.html#maker. The identity and links stay together above the games. -->
<script lang="ts">
  import FriendActivity from "./FriendActivity.svelte";
  import { getContext, tick, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { invalidateAll } from "$app/navigation";
  import Card from "../../lib/ui/Card.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { PersonMenu, type Change } from "../people/people.browser.ts";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import FollowsCard from "./FollowsCard.svelte";
  import RefusedPicture from "./RefusedPicture.svelte";
  import TakenDown from "./TakenDown.svelte";
  import { kept } from "./keep.ts";
  import Channels from "./Channels.svelte";
  import PersonTabs from "./PersonTabs.svelte";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import icons from "./library/social-icons.json";
  import PageReportCard from "./PageReport.svelte";
  import type { FollowTab, MakerScreen, PageReport, PersonTab, PersonList } from "./ports.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Sheet = "menu" | "ask" | "report" | null;
  let { profile, initialList = null, viewerHandle = null, languages, onhome, onretry, initial = null, menuState, phase, existing, following, followState, onfollow, feedback, tab, read, team = [] }: {
    /** Who is on the team, on a studio's page. */ team?: readonly { handle: string; name: string; photo: string | null }[];
    initialList?: FollowTab | null; viewerHandle?: string | null;
    tab?: PersonTab; read?: (tab: PersonTab, offset: number) => Promise<PersonList>;
    following?: boolean; followState?: "rest" | "saving"; onfollow?: () => void; feedback?: Snippet;
    languages?: readonly string[]; profile: MakerScreen; onhome?: () => void; onretry?: () => void; initial?: Sheet;
    menuState?: "block" | "restrict" | "saving" | "failed";
    phase?: "rest" | "thanks" | "failed"; existing?: PageReport;
  } = $props();
  const frame = getContext<FrameContext | undefined>(FRAME);
  const words = getWords();
  const copy = $derived(pickProfileWords(languages ?? words.locale));
  const people = $derived(pickPeopleWords(languages ?? words.locale));
  const m = $derived(copy.makerPage);
  // svelte-ignore state_referenced_locally
  let sheet = $state<Sheet>(initial);
  // svelte-ignore state_referenced_locally
  let list = $state(initialList);
  let counts = $state<HTMLDivElement>();
  async function closeList() {
    const opener = counts?.querySelector<HTMLButtonElement>(`[data-list="${list}"]`);
    list = null;
    await tick();
    if (document.documentElement.dataset.way !== "pointer") giveFocus(opener);
  }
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
  let attempt = $state(0);
  let immediate = $state<Change>();
  let notice = $state<{ message: string; undo: Change }>();
  function apply(change: Change) {
    notice = undefined;
    immediate = change;
    sheet = "menu";
  }
  async function saved({ kind, on }: Change) {
    if (profile.state !== "ready") return;
    const { name, kinds } = profile;
    const maker = kinds.includes("maker");
    const { toast, menu } = people;
    const message = kind === "mute"
      ? on ? toast.muted(name) + " " + (maker ? menu.makerMute : menu.memberMute) : maker ? toast.makerUnmuted : toast.unmuted
      : kind === "restrict" ? on ? toast.restricted(name) : toast.unrestricted(name)
      : on ? toast.blocked(name) : toast.unblocked(name);
    await invalidateAll();
    notice = kind === "block" && on ? undefined : { message, undo: { kind, on: !on } };
    await close();
  }
  async function close() {
    immediate = undefined;
    sheet = null;
    await tick();
    if (document.documentElement.dataset.way !== "pointer") giveFocus(actions?.querySelector("button"));
  }
</script>

{#snippet held()}<StatePill kind="waiting" word={copy.checks.held} />{/snippet}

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
    {@const blocked = profile.relation === "blocked"}
    {@const muted = profile.relation === "muted"}
    {@const firstTabs = profile.sections.findIndex(section => section === "reposts" || section === "reviews")}
    {@const fanClips = profile.privacy !== "friends" ? profile.fanClips : undefined}
    {@const channels = !blocked && !muted && profile.privacy !== "friends" ? profile.channels : undefined}
    {@const creatorTabs = (fanClips ? "clips" : "") + (channels ? "streams" : "")}
    <main class="maker rk-solid" data-themed={!!profile.look} inert={!!sheet || !!list}>
      <header>
        <IconButton icon="back" label={words.common.back} onclick={() => frame?.back()} />
        <div bind:this={actions}>
          {#if profile.own}
            <a class="edit" href={resolve(kept("/make/page"))}>{m.edit}</a>
          {:else}
            <IconButton icon="more" label={m.more} onkeydown={reachFeedback} aria-haspopup="dialog" onclick={() => { notice = undefined; sheet = signedIn ? "menu" : "ask"; }} />
          {/if}
        </div>
      </header>
      {#if profile.takenDown}<TakenDown reason={profile.takenDown} {languages} />
      {:else if profile.privacy === "hidden"}
        <Tile title={people.page.private}>
          {#snippet actions()}
            <form method="post" action={resolve("/make/page") + "?as=me"}>
              <Button type="submit">{people.page.publish}</Button>
            </form>
          {/snippet}
        </Tile>
      {/if}
      {#each ["photo", "banner"] as const as kind (kind)}
        {@const check = details?.checks?.[kind]}
        {#if check?.state === "refused"}
          <RefusedPicture {kind} reason={check.reason} keeps={!!details?.[kind]} {languages}>
            {#snippet actions()}<a class="another" href={resolve(kept(`/make/page/${kind}`))}><Icon name="image" />{copy.checks.another[kind]}</a>{/snippet}
          </RefusedPicture>
        {/if}
      {/each}
      {#if details?.banner}
        <div class="banner">
          <img src={details.banner} alt="" />
          {#if details.checks?.banner?.state === "held"}<div class="held" data-check="held">{@render held()}</div>{/if}
        </div>
      {/if}
      <div class="identity" data-stream={channels?.[0]?.live ? "live" : undefined}>
        {#if details}<Face size="big" src={details.photo ?? undefined} name={profile.name} />{/if}
        {#if details?.checks?.photo?.state === "held"}<div data-check="held">{@render held()}</div>{/if}
        <h1>{profile.name}</h1>
        <span>@{profile.handle}</span>
        {#if channels}<Channels {channels} {languages} summary />{/if}
        <div class="counts" bind:this={counts}>
          {#each ["followers", "following"] as const as kind (kind)}
            {#if blocked || profile.privacy === "friends"}
              <span><b>{profile.counts[kind].toLocaleString(words.locale)}</b> {people.follows[kind](profile.counts[kind])}</span>
            {:else}
              <button type="button" data-list={kind} aria-haspopup="dialog" onclick={() => list = kind}>
                <b>{profile.counts[kind].toLocaleString(words.locale)}</b> {people.follows[kind](profile.counts[kind])}
              </button>
            {/if}
          {/each}
          <span><b>{profile.counts.reviews.toLocaleString(words.locale)}</b> {people.page.reviewCount(profile.counts.reviews)}</span>
        </div>
        {#if details?.oneLine}<p>{details.oneLine}</p>{/if}
      </div>
      {#if notice}
        <Toast kind="undo" message={notice.message} onundo={() => notice && apply(notice.undo)} ongone={() => notice = undefined} />
      {/if}
      {#if blocked}
        <Button onclick={() => apply({ kind: "block", on: false })}>{people.menu.unblock}</Button>
      {:else}
        {#if muted}
          <Button onclick={() => apply({ kind: "mute", on: false })}>{people.menu.unmute}</Button>
        {/if}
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
                  {#if link.check}
                    <div class="link" data-check={link.check.state}>
                      <b>{link.title}</b>
                      {#if link.check.state === "held"}{@render held()}
                      {:else}<small>{words.common.sentence(copy.checks.link)} {copy.checks.linkReasons[link.check.reason]}</small>{/if}
                    </div>
                  {:else}
                    <a class="link" href={resolve("/out/[link]", { link: link.id })} data-sveltekit-reload>
                      <b>{link.title}</b>
                      {#if link.gameOn}<small>{m.gameOn(link.gameOn)}</small>{/if}
                    </a>
                  {/if}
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
          {:else if section === "activity" && profile.activity?.length}
            <FriendActivity lines={profile.activity} copy={people.activity} />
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
              {#key index === firstTabs && creatorTabs}
                <PersonTabs {languages} {handle} name={profile.name} copy={people.page} initial={tab} {read}
                  channels={index === firstTabs ? channels : undefined} own={profile.own}
                  fanClips={index === firstTabs ? fanClips : undefined}
                  tabs={next === "reposts" || next === "reviews" ? [section, next] : [section]} />
              {/key}
            {/if}
          {/if}
        {/each}
        {#if team.length}
          <section class="team" aria-labelledby="team-title">
            <h2 id="team-title">{m.team}</h2>
            <ul>
              {#each team as person (person.handle)}
                <li><a href={resolve("/[handle=at]", { handle: "@" + person.handle })}><Face name={person.name} src={person.photo ?? undefined} /><span><b>{person.name}</b><small>@{person.handle}</small></span></a></li>
              {/each}
            </ul>
          </section>
        {/if}
        {#if firstTabs === -1 && (fanClips || channels)}
          {#key creatorTabs}
            <PersonTabs {languages} {handle} name={profile.name} copy={people.page} {fanClips} {channels} own={profile.own} tabs={[]} />
          {/key}
        {/if}
      {/if}
      {#if !profile.own}
        <Button variant="plain" onclick={() => sheet = signedIn ? "report" : "ask"}>
          <Icon name="flag" />{people.menu.report}
        </Button>
      {/if}
    </main>
    {#if list && !blocked && profile.privacy !== "friends"}
      <FollowsCard {handle} name={profile.name} counts={profile.counts} initial={list} {viewerHandle}
        onclose={closeList} onlanguage={() => language = true} />
    {:else if sheet === "menu"}
      {#key attempt}
        {#await PersonMenu() then Menu}
          <Menu name={profile.name} {handle} maker={profile.kinds.includes("maker")} {muted} {blocked}
            restricted={profile.restricted} languages={languages ?? words.locale} {immediate} initial={menuState} onsaved={saved}
            onclose={close} onlanguage={() => language = true} onreport={() => sheet = "report"} />
        {:catch}
          <Card open title={profile.name} look="solid" onclose={close}>
            <FailedState title={people.menu.failed} line="" onretry={() => attempt++} />
          </Card>
        {/await}
      {/key}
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
  header :global(button.round:not(.rk-glass)), .link { background: var(--pg-card); color: var(--pg-text); }
  [data-themed="true"] :global(:focus-visible) { outline-color: var(--pg-text); }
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
  .counts { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; justify-content: center; text-transform: lowercase; }
  .counts button { background: none; border: 0; padding: 0; font: inherit; color: inherit; text-transform: inherit; cursor: pointer; min-height: var(--target); }
  .counts b { display: block; color: var(--pg-text); font-size: var(--text-lg); }
  .banner { position: relative; width: min(100%, var(--reading-width)); aspect-ratio: 3; }
  .banner img { width: 100%; height: 100%; object-fit: cover; border-radius: var(--radius-box); }
  .held { position: absolute; top: var(--space-3); right: var(--space-3); }
  .identity[data-stream="live"] :global(.face) {
    box-shadow: 0 0 0 var(--space-1) var(--pg-bg), 0 0 0 var(--space-2) var(--pg-text), 0 0 0 var(--space-3) var(--pg-bg);
    margin: var(--space-2);
  }
  .banner + .identity { margin-top: calc(-1 * var(--face) - var(--space-5)); position: relative; }
  .identity { display: grid; justify-items: center; text-align: center; gap: var(--space-2); max-width: var(--card-width-tablet); }
  h1 { margin: 0; font: var(--pg-title-weight) var(--title-lg) / var(--line-tight) var(--pg-font); }
  .identity > span, .counts span, .counts button, small { color: var(--pg-soft); font-size: var(--text-sm); }
  p { margin: var(--space-1) 0 0; font-size: var(--text-lg); }
  a, .link { display: grid; place-content: center; color: inherit; text-decoration: none; min-height: var(--target); text-align: center; border-radius: var(--radius-button); }
  .edit { padding-inline: var(--space-5); background: var(--pg-main); color: var(--pg-text); font-weight: var(--weight-strong); }
  [data-themed="true"] .edit { color: var(--pg-bg); }
  .another { display: inline-flex; align-items: center; gap: var(--space-3); justify-self: start; padding-inline: var(--space-5); background: var(--pg-bg); color: var(--pg-text); font-weight: var(--weight-strong); }
  .links { display: grid; width: min(100%, var(--card-width-tablet)); gap: var(--space-3); }
  .link { gap: var(--space-1); padding: var(--space-3) var(--space-4); }
  div.link { justify-items: center; gap: var(--space-2); }
  .social { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-2); }
  .social a { width: var(--target); color: var(--pg-accent); }
  svg { width: var(--icon); }
  .games {
    --gap: var(--space-4);
    width: min(100%, var(--reading-width)); display: grid; gap: var(--gap); justify-content: center;
    grid-template-columns: repeat(auto-fit, min(var(--game-tile), (100% - var(--gap)) / 2));
  }
  .games :global(a.game) { color: var(--pg-text); }
  .team { display: grid; gap: var(--space-3); width: min(100%, var(--card-width-tablet)); }
  h2 { margin: 0; font-size: var(--text-lg); font-weight: var(--weight-strong); }
  ul { display: grid; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
  .team a { grid-template-columns: auto minmax(0, 1fr); place-content: stretch; align-items: center; gap: var(--space-3); padding: var(--space-2) var(--space-3); background: var(--pg-card); color: var(--pg-text); text-align: left; }
  .team span:not(:global(.face)) { display: grid; gap: var(--space-1); }
  .pgone :global(section.page) { min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear, var(--space-5))); }
  @media (max-width: 37.5rem) {
    .maker { gap: var(--space-4); }
    h1 { font-size: var(--title-md); }
    .games { --gap: var(--space-3); }
  }
</style>
