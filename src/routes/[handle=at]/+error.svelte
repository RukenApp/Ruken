<script lang="ts">
  import { afterNavigate, goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { MakerPageScreen, wasMine } from "../../features/profiles/profiles.browser.ts";

  // Their own page, at a username they have since changed. The new entry says nothing yet, so this can't go round.
  let moved = $state(false);
  afterNavigate(() => {
    moved = page.status === 404 && page.data.signedIn === true && wasMine();
    if (moved) void goto(resolve("/me"), { replace: true });
  });
</script>

{#if moved}
  <MakerPageScreen profile={{ state: "loading" }} />
{:else if page.status === 404}
  <MakerPageScreen profile={{ state: "gone" }} onhome={() => goto(resolve("/feed"))} />
{:else}
  <MakerPageScreen profile={{ state: "failed" }} onretry={() => location.reload()} />
{/if}
