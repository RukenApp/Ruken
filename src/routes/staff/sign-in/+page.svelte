<script lang="ts">
  import { SignIn } from "../../../features/staff/staff.browser.ts";
  import type { PageProps } from "./$types";
  let { data, form }: PageProps = $props();
  // A press can answer with a new picture to scan, in place of the one the page opened with.
  const next = $derived(form?.problem === "changed" ? form.door : undefined);
  const door = $derived(next ?? data.door);
</script>

{#key door}<SignIn {door} problem={next ? "changed" : undefined} />{/key}
