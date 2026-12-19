<script lang="ts">
  import { PageRoom } from "../../../../features/profiles/profiles.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageRoom profile={data.profile} room="take-down" />
