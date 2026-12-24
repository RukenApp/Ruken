<script lang="ts">
  import { PostCase, PostGone } from "../../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view}{#if "gone" in data.view}<PostGone view={data.view} />{:else}<PostCase view={data.view} />{/if}{/key}
