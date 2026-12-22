<script lang="ts">
  import { SignIn } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.door}<SignIn door={data.door} />{/key}
