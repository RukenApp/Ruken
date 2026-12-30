<!-- The staff rooms are in English in every language, the library's blocks inside them too (plan, Slice 11.6). -->
<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { pressed, roomAt, StaffShell } from "../../features/staff/staff.browser.ts";
  import { setWords } from "../../lib/ui/words.ts";
  import { pickWords } from "../../lib/words/index.ts";
  import type { LayoutProps } from "./$types";
  let { children, data }: LayoutProps = $props();
  setWords(pickWords("en"));
  // What waits in each room is asked for beside the page and never by it, as counting it all takes longer than most pages do.
  afterNavigate(pressed);
</script>

<div lang="en">
  {#if data.shell}
    <StaffShell view={data.shell} current={roomAt(page.route.id)}>{@render children()}</StaffShell>
  {:else}{@render children()}{/if}
</div>

<style>
  div {
    display: contents;
  }
</style>
