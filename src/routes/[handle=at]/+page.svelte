<script lang="ts">
  import { MakerPageScreen } from "../../features/profiles/profiles.browser.ts";
  import { followMaker } from "../../features/actions/actions.browser.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import PageColours from "../../lib/ui/PageColours.svelte";
  import PageFeedback from "../PageFeedback.svelte";
  import { pageCommands } from "../page-actions.svelte.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const words = pickActionWords(getWords().locale);
  const actions = $derived.by(() => {
    const { handle, signedIn, name } = data.profile;
    const commands = pageCommands("/@" + handle, signedIn, words.failed);
    const follow = commands.toggle("follow", data.following, (id, on) => followMaker(handle, id, on), words.unfollowed(name));
    return { commands, follow };
  });
</script>

<svelte:head><title>{data.profile.name} @{data.profile.handle}</title></svelte:head>
{#key data.profile.handle + data.initialList}
  <PageColours look={data.profile.look}>
    <MakerPageScreen initialList={data.initialList} viewerHandle={data.viewerHandle} profile={data.profile} team={data.team} languages={data.languages} following={actions.follow.on}
      followState={actions.follow.phase} onfollow={actions.follow.tap}>
      {#snippet feedback()}<PageFeedback commands={actions.commands} />{/snippet}
    </MakerPageScreen>
  </PageColours>
{/key}
