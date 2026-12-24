<script lang="ts">
  import { ClipCase } from "../../../../../features/staff/staff.browser.ts";
  let { data } = $props();
</script>

{#key data.view.id}<ClipCase view={data.view} />{/key}
