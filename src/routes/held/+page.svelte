<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import HeldPage from "../../features/pages/HeldPage.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<HeldPage {...data.held} leaving={data.leaving} onhelp={() => goto(resolve("/(public)/help"))} />
