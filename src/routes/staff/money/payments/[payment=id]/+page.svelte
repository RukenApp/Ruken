<script lang="ts">
  import { PaymentPage } from "../../../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
</script>

<!-- What a why opened of one buyer never stays for the next payment. -->
{#key data.view.id}<PaymentPage view={data.view} />{/key}
