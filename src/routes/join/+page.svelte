<script lang="ts">
  import { JoinPage, backFromPaywall } from "../../features/membership/membership.browser.ts";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
</script>

<JoinPage
  onback={() => location.assign(backFromPaywall(data.next))}
  next={data.next}
  clips={data.clips}
  signedOut={data.signedOut}
  member={data.member}
  game={data.game}
/>
