<script lang="ts">
  import { linkComputerPage } from "../../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { form }: PageProps = $props();
</script>

{#await linkComputerPage() then screen}
  <screen.default ask={form?.ask ?? null} result={form?.result} key={form && "key" in form ? form.key : false} />
{/await}
