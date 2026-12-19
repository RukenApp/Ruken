<script lang="ts">
  import { PageEditor } from "../../../features/profiles/profiles.browser.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageEditor profile={data.profile} />
