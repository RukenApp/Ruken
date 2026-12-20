<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { HelpCase } from "../../../../../features/gethelp/gethelp.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>
{#key data.view}<HelpCase onback={() => goto(resolve("/staff/reports"))} view={data.view} />{/key}
