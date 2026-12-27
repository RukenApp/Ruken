<script lang="ts">
  import { Chats } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<Chats view={data.view} />
