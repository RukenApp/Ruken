<script lang="ts">
  import { page } from "$app/state";
  import { RoomMissing } from "../../../features/studio/studio.browser.ts";
</script>

<RoomMissing missing={page.status === 404} />
