<!-- Linktree, profile.html#maker and #player: who it is on one side, what they show on the other. An upright screen puts
     the first above the second. The menu is drawn here, inside the page's own colours. -->
<script lang="ts">
  import FriendActivity from "./FriendActivity.svelte";
  import { getContext, tick, untrack, type Snippet } from "svelte";
  import { resolve } from "$app/paths";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import { goto, invalidateAll } from "$app/navigation";
  import Card from "../../lib/ui/Card.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { PersonMenu, type Change } from "../people/people.browser.ts";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import GamepadHelpButton from "../../lib/ui/GamepadHelpButton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Later from "../../lib/ui/Later.svelte";
  import MenuBar from "../../lib/ui/MenuBar.svelte";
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
  import NoConnectionCard from "../../lib/ui/NoConnectionCard.svelte";
  import PersonTabs from "./PersonTabs.svelte";
  import { shareVia } from "../feed/feed.browser.ts";
  import { pickPeopleWords } from "../../lib/words/people/index.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import icons from "./library/social-icons.json";
  import PageReportCard from "./PageReport.svelte";
  import type { FollowTab, MakerScreen, OwnTabs, PageReport, PersonTab, PersonList } from "./ports.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { together } from "../../lib/words/together.ts";

  type Sheet = "menu" | "ask" | "report" | "share" | null;
  type View = "member" | "maker" | "creator";
  let {
    profile,
    initialList = null,
    viewerHandle = null,
    languages,
    onhome,
    onretry,
    initial = null,
    menuState,
    phase,
    existing,
    following,
    followState,
    onfollow,
    feedback,
    tab,
    read,
    view: firstView,
    mine,
    inboxNew = 0,
    team = [],
  }: {
    /** Your own page's private lists, in the tabs beside Reposts and Reviews. */
    mine?: OwnTabs;
    view?: View;
    inboxNew?: number;
    /** Who is on the team, on a studio's page. */ team?: readonly {
      handle: string;
      name: string;
      photo: string | null;
    }[];
    initialList?: FollowTab | null;
    viewerHandle?: string | null;
    tab?: PersonTab;
    read?: (tab: PersonTab, offset: number) => Promise<PersonList>;
    following?: boolean;
    followState?: "rest" | "saving";
    onfollow?: () => void;
    feedback?: Snippet;
    languages?: readonly string[];
    profile: MakerScreen;
    onhome?: () => void;
    onretry?: () => void;
    initial?: Sheet;
    menuState?: "block" | "restrict" | "saving" | "failed";
    phase?: "rest" | "thanks" | "failed";
    existing?: PageReport;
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
  let opener: HTMLElement | undefined;
  /** Where signing in leads: You in the menu goes to your own page, and anything else, left empty, comes back here. */
  let after = $state("");
  function show(next: Sheet, from: EventTarget | null, to = "") {
    notice = undefined;
    opener = from as HTMLElement;
    after = to;
    sheet = next;
  }

  /** What this person is here, one part of the switch each. Nobody is less than a member, and a maker whose games can't be
   *  shown, because they hid them or the visitor is too young, has no empty part. */
  const views = $derived.by((): View[] => {
    if (profile.state !== "ready" || profile.relation === "blocked") return ["member"];
    const shows =
      profile.privacy !== "friends" && (profile.fanClips || (profile.channels && profile.relation !== "muted"));
    return [
      "member",
      ...(profile.kinds.includes("maker") && profile.games.length ? ["maker" as const] : []),
      ...(shows ? ["creator" as const] : []),
    ];
  });
  let picked = $state(untrack(() => firstView ?? (tab ? "member" : undefined)));
  // A maker's games come first. Without any, your own page opens at your Library and a creator's at their clips.
  const view = $derived(
    picked && views.includes(picked) ? picked : views.includes("maker") ? "maker" : mine ? "member" : views.at(-1)!,
  );
  let open = $state<string | undefined>(untrack(() => tab));
  function pick(next: View, list?: string) {
    picked = next;
    open = list;
  }
  let content = $state<HTMLElement>();
  async function showReviews() {
    pick("member", "reviews");
    await tick();
    giveFocus(content?.querySelector<HTMLElement>('[role="tab"][data-value="reviews"]'));
  }
  function go(place: "feed" | "studio" | "inbox" | "you", button: HTMLButtonElement) {
    if (place === "you" && profile.state === "ready" && !profile.signedIn) return show("ask", button, "/me");
    void goto(
      resolve(place === "studio" ? "/studio" : place === "inbox" ? "/inbox" : place === "you" ? "/me" : "/feed"),
    );
  }
  // The pad otherwise skips fixed feedback on its way down to Follow.
  function reachFeedback(event: KeyboardEvent) {
    if (event.key !== "ArrowDown") return;
    const action = actions?.closest("main")?.querySelector<HTMLButtonElement>(".toast button");
    if (action) {
      event.preventDefault();
      action.focus({ focusVisible: true });
    }
  }
  const isList = (section?: string): section is PersonTab => section === "reposts" || section === "reviews";
  let attempt = $state(0);
  let immediate = $state<Change>();
  let notice = $state<{ message: string; undo: Change }>();
  function apply(change: Change) {
    notice = undefined;
    opener = undefined;
    immediate = change;
    sheet = "menu";
  }
  async function saved({ kind, on }: Change) {
    if (profile.state !== "ready") return;
    const { name, kinds } = profile;
    const maker = kinds.includes("maker");
    const { toast, menu } = people;
    const message =
      kind === "mute"
        ? on
          ? together(toast.muted(name), maker ? menu.makerMute : menu.memberMute)
          : maker
            ? toast.makerUnmuted
            : toast.unmuted
        : kind === "restrict"
          ? on
            ? toast.restricted(name)
            : toast.unrestricted(name)
          : on
            ? toast.blocked(name)
            : toast.unblocked(name);
    await invalidateAll();
    notice = kind === "block" && on ? undefined : { message, undo: { kind, on: !on } };
    await close();
  }
  async function close() {
    immediate = undefined;
    sheet = null;
    await tick();
    const { pad, way } = document.documentElement.dataset;
    if (pad !== "on" && way === "pointer") {
      // Safari would leave a ring on what was tapped.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      opener?.blur();
    } else giveFocus(opener?.isConnected ? opener : actions?.querySelector("[data-more]"));
  }
</script>

{#snippet held()}<StatePill kind="waiting" word={copy.checks.held} />{/snippet}

<svelte:head>
  {#if profile.state === "ready" && profile.noindex}<meta name="robots" content="noindex" />{/if}
</svelte:head>

<div
  data-maker-page
  data-state={profile.state}
  data-relation={profile.state === "ready" ? profile.relation : undefined}
  data-privacy={profile.state === "ready" ? profile.privacy : undefined}
>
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
    {@const fanClips = profile.privacy !== "friends" ? profile.fanClips : undefined}
    {@const channels = !blocked && !muted && profile.privacy !== "friends" ? profile.channels : undefined}
    {@const reads = profile.privacy !== "friends" && !blocked}
    {@const sections = profile.sections.filter(
      section => section === "links" || (section === "games") === (view === "maker"),
    )}
    {@const first = profile.games[0]}
    <div class="page" data-themed={!!profile.look}>
      <main class="maker rk-solid" data-view={view} inert={(!!sheet && sheet !== "share") || !!list}>
        <header bind:this={actions}>
          <IconButton icon="back" label={words.common.back} onclick={() => frame?.back()} />
          <span>
            <GamepadHelpButton />
            <span class="search">
              <IconButton icon="search" label={words.common.search} onclick={() => goto(resolve("/search"))} />
            </span>
            {#if handle && profile.privacy !== "hidden"}<IconButton
                icon="share"
                label={m.share}
                aria-haspopup="dialog"
                onclick={event => show("share", event.currentTarget)}
              />{/if}
            {#if profile.own}
              <IconButton icon="gear" label={words.feed.settings} onclick={() => location.assign("/settings")} />
            {:else}
              <IconButton
                icon="more"
                label={m.more}
                data-more=""
                onkeydown={reachFeedback}
                aria-haspopup="dialog"
                onclick={event => show(signedIn ? "menu" : "ask", event.currentTarget)}
              />
            {/if}
          </span>
        </header>
        {#if frame && frame.now !== "on"}
          <div class="offline"><NoConnectionCard now={frame.now} onretry={() => frame.retry()} /></div>
        {:else}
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
                {#snippet actions()}<a class="another" href={resolve(kept(`/make/page/${kind}`))}>
                    <Icon name="image" />{copy.checks.another[kind]}
                  </a>{/snippet}
              </RefusedPicture>
            {/if}
          {/each}
          {#if details?.banner}
            <div class="banner">
              <img src={details.banner} alt="" />
              {#if details.checks?.banner?.state === "held"}<div class="held" data-check="held">
                  {@render held()}
                </div>{/if}
            </div>
          {/if}
          <div class="columns">
            <div class="identity" class:faceless={!details} data-stream={channels?.[0]?.live ? "live" : undefined}>
              {#if details}<div class="photo">
                  <Face size="big" src={details.photo ?? undefined} name={profile.name} />
                </div>{/if}
              {#if details?.checks?.photo?.state === "held"}<div data-check="held">{@render held()}</div>{/if}
              <h1>{profile.name}</h1>
              {#if handle}<span class="address">{"ruken.io/@" + handle}</span>{/if}
              {#if views.length > 1}
                <div class="kinds" role="group" aria-label={m.kinds.label}>
                  {#each views as kind (kind)}
                    <button type="button" aria-pressed={kind === view} onclick={() => pick(kind)}>
                      {m.kinds[kind]}{#if kind === view}<Icon name="check" size="small" />{/if}
                    </button>
                  {/each}
                </div>
              {/if}
              <div class="acts">
                {#if blocked}
                  <Button wide onclick={() => apply({ kind: "block", on: false })}>{people.menu.unblock}</Button>
                {:else}
                  {#if muted}<Button wide onclick={() => apply({ kind: "mute", on: false })}>
                      {people.menu.unmute}
                    </Button>{/if}
                  {#if profile.own}
                    <a class="edit" href={resolve(kept("/make/page"))}><Icon name="edit" size="small" />{m.edit}</a>
                  {:else}
                    <FollowButton {following} state={followState} onclick={onfollow} />
                  {/if}
                {/if}
              </div>
              {#if details?.oneLine}<p>{details.oneLine}</p>{/if}
              {#if channels}<Channels {channels} {languages} summary />{/if}
              <div class="counts" bind:this={counts}>
                {#each ["followers", "following"] as const as kind (kind)}
                  {#if !reads}
                    <span>
                      <b>{profile.counts[kind].toLocaleString(words.locale)}</b>
                      {people.follows[kind](profile.counts[kind])}
                    </span>
                  {:else}
                    <button type="button" data-list={kind} aria-haspopup="dialog" onclick={() => (list = kind)}>
                      <b>{profile.counts[kind].toLocaleString(words.locale)}</b>
                      <span>{people.follows[kind](profile.counts[kind])}</span>
                    </button>
                  {/if}
                {/each}
                {#if view === "maker" && profile.games.length}
                  <span>
                    <b>{profile.games.length.toLocaleString(words.locale)}</b>
                    {m.gameCount(profile.games.length)}
                  </span>
                {:else if reads && profile.sections.includes("reviews")}
                  <button type="button" onclick={showReviews}>
                    <b>{profile.counts.reviews.toLocaleString(words.locale)}</b>
                    <span>{people.page.reviewCount(profile.counts.reviews)}</span>
                  </button>
                {:else}
                  <span>
                    <b>{profile.counts.reviews.toLocaleString(words.locale)}</b>
                    {people.page.reviewCount(profile.counts.reviews)}
                  </span>
                {/if}
              </div>
            </div>
            {#if notice}
              <Toast
                kind="undo"
                message={notice.message}
                onundo={() => notice && apply(notice.undo)}
                ongone={() => (notice = undefined)}
              />
            {/if}
            {#if !blocked}{@render feedback?.()}{/if}
            <div class="content" bind:this={content}>
              {#if !blocked}
                {#if profile.privacy === "friends"}<p>{people.page.friends}</p>{/if}
                {#if view === "maker" && first}
                  <div class="top" data-top-game>
                    {#if first.poster}<img src={first.poster} alt="" />{/if}
                    <div>
                      <b>{first.name}</b>
                      <a href={resolve("/play/[slug]", { slug: first.slug })} aria-label={m.play(first.name)}>
                        <Icon name="play" size="small" filled />{words.play.play}
                      </a>
                    </div>
                  </div>
                {/if}
                {#if view === "creator" || (view === "member" && mine)}
                  {#key view}
                    <!-- Your own lists and a creator's clips come before the rest, whatever order was saved. -->
                    <PersonTabs
                      {languages}
                      {handle}
                      name={profile.name}
                      copy={people.page}
                      bind:value={open}
                      {read}
                      own={profile.own}
                      channels={view === "creator" ? channels : undefined}
                      fanClips={view === "creator" ? fanClips : undefined}
                      mine={view === "member" ? mine : undefined}
                      tabs={view === "member" && reads ? sections.filter(isList) : []}
                    />
                  {/key}
                {/if}
                {#each view === "creator" ? sections.filter(section => section === "links") : sections as section, index (section)}
                  {#if section === "links"}
                    {#if details?.links.length}
                      <nav class="links" aria-label={m.links}>
                        {#each details.links as link (link.id)}
                          {#if link.check}
                            <div class="link" data-check={link.check.state}>
                              <b>{link.title}</b>
                              {#if link.check.state === "held"}{@render held()}
                              {:else}<small>
                                  {together(
                                    words.common.sentence(copy.checks.link),
                                    copy.checks.linkReasons[link.check.reason],
                                  )}
                                </small>{/if}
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
                          <a
                            href={resolve("/out/[link]", { link: link.id })}
                            data-sveltekit-reload
                            aria-label={link.title}
                          >
                            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
                              <path d={icons[link.site]} />
                            </svg>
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
                          {#snippet picture()}{#if game.poster}<img
                                src={game.poster}
                                alt=""
                                loading="lazy"
                              />{/if}{/snippet}
                        </GameTile>
                      {/each}
                    </section>
                  {:else if reads && !mine && isList(section) && !isList(sections[index - 1])}
                    {@const next = sections[index + 1]}
                    <PersonTabs
                      {languages}
                      {handle}
                      name={profile.name}
                      copy={people.page}
                      bind:value={open}
                      {read}
                      tabs={isList(next) ? [section, next] : [section]}
                    />
                  {/if}
                {/each}
                {#if team.length}
                  <section class="team" aria-labelledby="team-title">
                    <h2 id="team-title">{m.team}</h2>
                    <ul>
                      {#each team as person (person.handle)}
                        <li>
                          <a href={resolve("/[handle=at]", { handle: "@" + person.handle })}>
                            <Face name={person.name} src={person.photo ?? undefined} /><span>
                              <b>{person.name}</b><small>@{person.handle}</small>
                            </span>
                          </a>
                        </li>
                      {/each}
                    </ul>
                  </section>
                {/if}
              {/if}
              {#if !profile.own}
                <div class="report">
                  <Button variant="plain" onclick={event => show(signedIn ? "report" : "ask", event.currentTarget)}>
                    <Icon name="flag" size="small" />{people.menu.report}
                  </Button>
                </div>
              {/if}
            </div>
          </div>
        {/if}
      </main>
      <MenuBar
        current={profile.own ? "you" : undefined}
        {inboxNew}
        onsearch={() => goto(resolve("/search"))}
        onpick={go}
      />
    </div>
    {#if list && !blocked && profile.privacy !== "friends"}
      <FollowsCard
        {handle}
        name={profile.name}
        counts={profile.counts}
        initial={list}
        {viewerHandle}
        onclose={closeList}
        onlanguage={() => (language = true)}
      />
    {:else if sheet === "menu"}
      {#key attempt}
        {#await PersonMenu() then Menu}
          <Menu
            name={profile.name}
            {handle}
            maker={profile.kinds.includes("maker")}
            {muted}
            {blocked}
            restricted={profile.restricted}
            languages={languages ?? words.locale}
            {immediate}
            initial={menuState}
            onsaved={saved}
            onclose={close}
            onlanguage={() => (language = true)}
            onreport={() => (sheet = "report")}
          />
        {:catch}
          <Card open title={profile.name} look="solid" onclose={close}>
            <FailedState title={people.menu.failed} line="" onretry={() => attempt++} />
          </Card>
        {/await}
      {/key}
    {:else if sheet === "report"}
      <PageReportCard
        {profile}
        {languages}
        initial={phase}
        {existing}
        onclose={close}
        onlanguage={() => (language = true)}
      />
    {:else if sheet === "ask"}
      <SignInAskCard
        open
        onclose={close}
        onsignin={() => location.assign("/sign-in?next=" + (after || "/@" + handle))}
        onmake={() => location.assign("/sign-up?next=" + (after || "/@" + handle))}
      />
    {/if}
    {#if sheet === "share"}
      <Later
        open
        load={() => import("../../lib/ui/ShareCard.svelte")}
        name={profile.name}
        link={location.origin + "/@" + handle}
        linkAlone
        onclose={close}
        onway={(way: string) => shareVia(way, profile.name, location.origin + "/@" + handle)}
      />
    {/if}
    {#if language}<LanguagePicker bind:open={language} solid />{/if}
  {/if}
</div>

<style>
  .page {
    min-height: 100dvh;
    background: var(--pg-bg);
    color: var(--pg-text);
  }
  .maker {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-3);
    width: 100%;
    max-width: calc(var(--target-big) * 10 + 2 * var(--edge));
    margin: auto;
    padding: 0 var(--edge) calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap) + var(--space-5));
    overflow-wrap: anywhere;
  }
  header {
    position: sticky;
    top: 0;
    border-top: var(--window-top) solid transparent;
    z-index: var(--layer-top);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-block: var(--space-3);
    background: var(--pg-bg);
  }
  header span {
    display: flex;
    gap: var(--space-2);
  }
  .link {
    background: var(--pg-card);
    color: var(--pg-text);
  }
  /* What a key reaches stops clear of the row at the top and the menu at the bottom. */
  .maker :global(:is(button, a, input):not(header *)) {
    scroll-margin-block: calc(var(--target) + 2 * var(--space-3) + var(--window-top))
      calc(var(--menu-item) + 2 * var(--space-2) + var(--menu-gap) + var(--space-3));
  }
  .offline {
    display: grid;
    place-items: center;
    min-height: 60vh;
  }
  [data-themed="true"] :global(:focus-visible) {
    outline-color: var(--pg-text);
  }
  .maker :global(.toast) {
    top: var(--toast-top);
    bottom: auto;
  }
  @media (orientation: landscape) and (min-width: 43rem) {
    .maker :global(.toast) {
      left: auto;
      right: var(--edge);
      transform: none;
      max-width: 50%;
    }
  }
  [data-themed="true"] {
    --felt: var(--pg-bg);
    --felt-raised: var(--pg-card);
    --felt-deep: var(--pg-card);
    --chalk: var(--pg-text);
    --pay: var(--pg-text);
    --pay-light: var(--pg-text);
    --sage: var(--pg-text);
    --coral: var(--pg-text);
    --toast-edge: var(--pg-text);
    --menu-on: var(--pg-bg);
  }
  [data-themed="true"] :global(.button.main) {
    color: var(--pg-card);
  }

  .banner {
    position: relative;
    height: calc(var(--target) * 3);
  }
  .banner img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: var(--radius-tile);
  }
  .held {
    position: absolute;
    top: var(--space-3);
    right: var(--space-3);
  }
  .columns,
  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-5);
    min-width: 0;
  }
  .identity {
    --photo: calc(var(--face-small) * 3);
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    justify-items: center;
    text-align: center;
    gap: var(--space-3);
  }
  .photo {
    position: relative;
  }
  .photo :global(.face) {
    display: block;
    width: var(--photo);
    height: var(--photo);
    box-shadow:
      0 0 0 var(--line) var(--pg-bg),
      0 0 0 calc(2 * var(--line)) var(--pg-text);
  }
  .identity[data-stream="live"] :global(.face) {
    box-shadow:
      0 0 0 var(--space-1) var(--pg-bg),
      0 0 0 var(--space-2) var(--pg-text),
      0 0 0 var(--space-3) var(--pg-bg);
  }
  .banner + .columns .photo {
    margin-top: calc(var(--photo) * -0.6 - var(--space-3));
  }
  h1 {
    margin: 0;
    font: var(--pg-title-weight) var(--title-lg) / var(--line-tight) var(--pg-font);
  }
  .address,
  small {
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  p {
    margin: 0;
    font-size: var(--text-lg);
  }
  .kinds {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: var(--space-1);
    padding: var(--space-1);
    border-radius: var(--radius-field);
    background: var(--pg-card);
  }
  .kinds button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-width: calc(var(--target) * 1.7);
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--pg-text);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  .kinds:not(:lang(en)) button {
    gap: var(--space-1);
    padding-inline: var(--space-1);
    font-size: var(--text-sm);
  }
  .kinds [aria-pressed="true"] {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  [data-themed="true"] .kinds [aria-pressed="true"],
  [data-themed="true"] .top a {
    background: var(--pg-text);
    color: var(--pg-card);
  }
  .acts {
    display: grid;
    gap: var(--space-3);
    width: min(100%, calc(var(--target) * 3.6));
  }
  .edit,
  .maker :global(.follow) {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    width: 100%;
    min-height: var(--target);
    border-radius: var(--radius-button);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
  }
  .edit,
  .maker :global(.follow:not(.on)) {
    background: var(--pg-main);
    box-shadow: none;
    color: var(--pg-text);
  }
  [data-themed="true"] .edit,
  [data-themed="true"] :global(.follow:not(.on)) {
    color: var(--pg-bg);
  }
  .maker :global(.follow.on) {
    background: var(--pg-card);
    box-shadow: none;
    color: var(--pg-text);
  }
  .counts {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    column-gap: var(--space-4);
    color: var(--pg-soft);
    font-size: var(--text-md);
    text-transform: lowercase;
  }
  .counts:has(button) {
    margin-block: calc(-1 * var(--space-2));
  }
  .counts button {
    min-height: var(--target-small);
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-transform: inherit;
    text-decoration: underline dotted;
    text-underline-offset: var(--space-1);
    cursor: pointer;
  }
  .counts b {
    color: var(--pg-text);
  }
  a,
  .link {
    display: grid;
    place-content: center;
    color: inherit;
    text-decoration: none;
    min-height: var(--target);
    text-align: center;
    border-radius: var(--radius-button);
  }
  .another {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    justify-self: start;
    padding-inline: var(--space-5);
    background: var(--pg-bg);
    color: var(--pg-text);
    font-weight: var(--weight-strong);
  }
  .content > p {
    text-align: center;
  }
  .top {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  .top > img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .top > div {
    position: absolute;
    inset: auto var(--space-3) var(--space-3);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
    border-radius: var(--radius-field);
    background: var(--pg-card);
  }
  .top b {
    flex: 1;
    min-width: 0;
    font-size: var(--text-lg);
  }
  .top a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    flex: none;
    padding: 0 var(--space-5);
    border-radius: var(--radius-chip);
    background: var(--pg-main);
    font-weight: var(--weight-strong);
  }
  .links {
    display: grid;
    gap: var(--space-3);
  }
  .link {
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
  }
  div.link {
    justify-items: center;
    gap: var(--space-2);
  }
  .social {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--space-2);
  }
  .social a {
    width: var(--target);
    color: var(--pg-accent);
  }
  svg {
    width: var(--icon);
  }
  .games {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .games :global(a.game) {
    color: var(--pg-text);
  }
  .team {
    display: grid;
    gap: var(--space-3);
  }
  .team h2 {
    margin: 0;
    font-size: var(--text-lg);
    font-weight: var(--weight-strong);
  }
  .team ul {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .team a {
    grid-template-columns: auto minmax(0, 1fr);
    place-content: stretch;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-3);
    background: var(--pg-card);
    color: var(--pg-text);
    text-align: left;
  }
  .team span:not(:global(.face)) {
    display: grid;
    gap: var(--space-1);
  }
  .report {
    justify-self: center;
  }
  .report :global(.button) {
    color: var(--pg-soft);
    font-size: var(--text-md);
    gap: var(--space-2);
  }
  .pgone :global(section.page) {
    min-height: calc(100dvh - var(--top-row-height) - var(--menu-clear, var(--space-5)));
  }

  /* The menu floats over boxes of its own colour here, so a ring keeps it apart (profile.html). */
  @media (orientation: portrait) {
    .page > :global(nav) {
      box-shadow: 0 0 0 var(--space-1) var(--pg-bg);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .banner {
      height: calc(var(--target) * 2);
    }
    .identity {
      --photo: calc(var(--face-small) * 2);
      gap: var(--space-2);
    }
    .columns {
      gap: var(--space-4);
    }
    h1 {
      font-size: var(--title-md);
    }
    p {
      font-size: var(--text-md);
    }
    .acts {
      width: 100%;
    }
    .games {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  /* Sideways and on a computer the two stand side by side. The menu is at the top left, or down the left edge. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .maker {
      max-width: none;
      padding-bottom: var(--space-4);
    }
    header {
      padding-left: calc(var(--space-3) + 4 * var(--target) + 5 * var(--space-1));
    }
    .banner {
      height: calc(var(--face) * 2);
    }
    .columns {
      grid-template-columns: calc(var(--target) * 4.8) minmax(0, 1fr);
    }
    .identity {
      --photo: var(--target-big);
      justify-items: start;
      text-align: left;
      gap: var(--space-2);
      padding-left: var(--space-1);
    }
    .banner + .columns .photo {
      margin-top: 0;
    }
    h1 {
      font-size: var(--title-sm);
    }
    p {
      font-size: var(--text-md);
    }
    .acts,
    .kinds {
      width: 100%;
    }
    .counts {
      justify-content: start;
      column-gap: var(--space-2);
      font-size: var(--text-sm);
    }
    .edit,
    .maker :global(.follow) {
      min-height: var(--target-small);
      font-size: var(--text-md);
    }
    .kinds button {
      min-width: 0;
    }
    .games {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .maker {
      max-width: calc(var(--rail-width) + 2 * var(--space-5) + var(--target-big) * 16.4 + var(--edge));
      margin: 0;
      padding: 0 var(--edge) var(--space-7) calc(var(--rail-width) + 2 * var(--space-5));
    }
    .search {
      display: none;
    }
    .banner {
      height: calc(var(--face) * 5);
    }
    .columns {
      grid-template-columns: calc(var(--target-big) * 5) minmax(0, 1fr);
      column-gap: calc(var(--space-5) * 2);
    }
    .identity {
      position: relative;
      justify-items: start;
      align-self: start;
      text-align: left;
      padding: var(--space-6);
      border-radius: var(--radius-drop);
      background: var(--pg-card);
    }
    .banner + .columns .identity {
      margin-top: calc(-2 * var(--space-3));
    }
    .banner + .columns .content {
      padding-top: var(--space-3);
    }
    .banner + .columns .photo {
      margin-top: calc(var(--photo) * -0.8);
    }
    .acts,
    .kinds {
      width: 100%;
    }
    .kinds,
    .maker :global(.follow.on) {
      background: var(--pg-bg);
    }
    .kinds button {
      min-width: 0;
    }
    .counts {
      justify-content: start;
      font-size: var(--text-sm);
      column-gap: var(--space-3);
    }
  }
</style>
