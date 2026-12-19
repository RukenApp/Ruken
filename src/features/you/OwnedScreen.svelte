<!-- Xbox Game Pass library. -->
<script lang="ts">
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import PrivateLine from "./PrivateLine.svelte";
  import { visit, words } from "./controls.svelte.ts";

  let language = $state(false);
  const w = words();
</script>

<Card open onlanguage={() => language = true} look="solid" title={w.owned} onclose={() => visit("/me")}>
  <div data-you="owned" data-state="empty">
    <PrivateLine />
    <EmptyState icon="bag" title={w.empty.owned[0]} line={w.empty.owned[1]} action={w.find} onaction={() => visit("/feed")} />
  </div>
</Card>
<LanguagePicker solid bind:open={language} />
