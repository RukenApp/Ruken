<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { MakerPageScreen } from "../../features/profiles/profiles.browser.ts";
</script>

{#if page.status === 404}
  <MakerPageScreen profile={{ state: "gone" }} onhome={() => goto(resolve("/feed"))} />
{:else}
  <MakerPageScreen profile={{ state: "failed" }} onretry={() => location.reload()} />
{/if}
