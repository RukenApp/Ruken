<script lang="ts">
  import { page } from "$app/state";
  import { LinkRooms } from "../../../../../features/profiles/profiles.browser.ts";
  import type { LayoutProps } from "./$types";

  let { data, children, params }: LayoutProps = $props();
</script>

{#key params.link}
  <LinkRooms link={data.link} where={page.route.id?.endsWith("/where")} />
{/key}
{@render children()}
