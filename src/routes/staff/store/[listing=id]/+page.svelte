<script lang="ts">
  import { ListingCase } from "../../../../features/staff/staff.browser.ts";
  import { page } from "$app/state";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}<ListingCase
    view={data.view}
    initial={page.url.searchParams.has("back") && !data.view.own ? "sent_back" : undefined}
  />{/key}
