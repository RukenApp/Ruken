<script lang="ts">
  import { PayPage } from "../../../features/membership/membership.browser.ts";
  import type { PageData } from "./$types";
  let { data }: { data: PageData } = $props();
</script>

<PayPage onback={() => location.assign("/join?next=" + encodeURIComponent(data.next))} clips={data.clips} next={data.next} available={data.available} />
