<script lang="ts">
  import { linkComputerPage } from "../../../features/accounts/accounts.browser.ts";
  import type { PageProps } from "./$types";
  let { data, form }: PageProps = $props();
</script>

{#await linkComputerPage() then screen}
  <screen.default ask={data.ask} result={form?.result ?? data.problem} key={form && "key" in form ? form.key : false} />
{/await}
