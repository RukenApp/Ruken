<script lang="ts">
  import { JoinPage, backFromPaywall } from "../../../features/membership/membership.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<JoinPage
  onback={() => location.assign(backFromPaywall(data.next))}
  next={data.next}
  clips={data.clips}
  signedOut={data.signedOut}
  member={data.member}
  game={data.game}
  from={data.from}
/>
