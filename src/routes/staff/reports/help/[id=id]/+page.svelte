<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { HelpCase } from "../../../../../features/gethelp/gethelp.browser.ts";
  import { AIFinding, RoomsButton } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<svelte:head><meta name="robots" content="noindex" /></svelte:head>
{#key data.view}<HelpCase onback={() => goto(resolve("/staff/reports"))} view={data.view}>
  {#snippet buttons()}<RoomsButton />{/snippet}
  {#snippet finding()}<AIFinding view={data.view.ai} would="does" />{/snippet}
</HelpCase>{/key}
