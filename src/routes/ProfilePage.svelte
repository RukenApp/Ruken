<!-- One page for everyone, your own included: `/me` leads to it. -->
<script lang="ts">
  import { UseAs } from "../features/studios/studios.browser.ts";
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { MakerPageScreen, markMine } from "../features/profiles/profiles.browser.ts";
  import { followMaker } from "../features/actions/actions.browser.ts";
  import { MarkGrid, OwnLibrary, PrivateLine } from "../features/you/you.browser.ts";
  import { getWords } from "../lib/ui/words.ts";
  import { pickActionWords } from "../lib/words/actions/index.ts";
  import { pickYouWords } from "../lib/words/you/index.ts";
  import PageColours from "../lib/ui/PageColours.svelte";
  import { makerFacts } from "../features/pages/facts.ts";
  import PageHead from "../features/pages/PageHead.svelte";
  import Later from "../lib/ui/Later.svelte";
  import PageFeedback from "./PageFeedback.svelte";
  import { pageCommands } from "./page-actions.svelte.ts";
  import type { PageData as Loaded } from "./[handle=at]/$types";

  type PageData = Extract<Loaded, { profile: object }>;

  let {
    data,
  }: {
    data: Pick<PageData, "profile" | "following" | "initialList" | "viewerHandle" | "languages" | "own"> &
      Partial<Pick<PageData, "team">>;
  } = $props();
  const { locale } = getWords(),
    words = pickActionWords(locale),
    you = pickYouWords(locale);
  let near = $state<{ x: number; y: number }>(),
    switching = $state(false);
  const actions = $derived.by(() => {
    const { handle, signedIn, name } = data.profile;
    const commands = pageCommands("/@" + handle, signedIn, words.failed, page.data.using);
    const follow = commands.toggle(
      "follow",
      data.following,
      (id, on) => followMaker(handle, id, on),
      words.unfollowed(name),
      page.data.using ? words.as.follow(page.data.using.name) : undefined,
    );
    return { commands, follow };
  });
  // For the day they change their username ([handle=at]/+error.svelte).
  afterNavigate(() => {
    if (data.own) markMine();
  });
</script>

{#snippet library()}{#if data.own?.home}<OwnLibrary {...data.own.home} />{/if}{/snippet}
{#snippet saved()}{#if data.own}<div class="list">
      <PrivateLine studio={!!page.data.using} /><MarkGrid tall tab="saved" {...data.own.saved} />
    </div>{/if}{/snippet}
{#snippet liked()}{#if data.own}<div class="list">
      <PrivateLine studio={!!page.data.using} /><MarkGrid tall tab="liked" {...data.own.liked} />
    </div>{/if}{/snippet}

<PageHead
  title="{data.profile.name} @{data.profile.handle}"
  description={data.profile.details?.oneLine || `${data.profile.name} @${data.profile.handle}`}
  path="/@{data.profile.handle}"
  image={data.profile.details?.banner ?? data.profile.details?.photo ?? data.profile.games[0]?.poster}
  alt={data.profile.name}
  facts={makerFacts({ ...data.profile, line: data.profile.details?.oneLine })}
/>
{#key data.profile.handle + data.initialList}
  <PageColours look={data.profile.look}>
    <MakerPageScreen
      initialList={data.initialList}
      viewerHandle={data.viewerHandle}
      profile={data.profile}
      team={data.team}
      languages={data.languages}
      following={actions.follow.on}
      followState={actions.follow.phase}
      onfollow={actions.follow.tap}
      inboxNew={page.data.inboxNew}
      mine={data.own
        ? {
            library: data.own.home ? { label: you.tabName, list: library } : undefined,
            saved: { label: you.lists.saved, list: saved },
            liked: { label: you.lists.liked, list: liked },
          }
        : undefined}
      onswitch={page.data.switches
        ? at => {
            near = at;
            switching = true;
          }
        : undefined}
    >
      {#snippet feedback()}<PageFeedback commands={actions.commands} />{/snippet}
    </MakerPageScreen>
  </PageColours>
{/key}
<Later bind:open={switching} load={UseAs} {near} />

<style>
  .list {
    display: grid;
    gap: var(--space-3);
  }
</style>
