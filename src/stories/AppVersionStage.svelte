<!-- "A new version is ready" on a feed that can be left and come back to. Not part of the library. -->
<script lang="ts">
  import AppVersion from "../features/app-version/AppVersion.svelte";
  import PublicStage from "./PublicStage.svelte";

  let times = $state(1);
</script>

<PublicStage>
  <button
    type="button"
    data-times={times}
    onclick={() => {
      times++;
    }}
  >
    Go somewhere and back
  </button>
  {#key times}<AppVersion path="/feed" what="newer" />{/key}
</PublicStage>
