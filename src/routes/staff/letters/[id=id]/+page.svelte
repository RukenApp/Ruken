<script lang="ts">
  import { LetterPage } from "../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

{#key data.view.id}<LetterPage view={data.view} />{/key}
