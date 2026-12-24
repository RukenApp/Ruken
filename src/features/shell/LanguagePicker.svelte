<!-- The language card on any page (Game Pass). Its code comes with the first press: LanguageChoice.svelte draws it. -->
<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Later from "../../lib/ui/Later.svelte";
  import type LanguageChoice from "./LanguageChoice.svelte";

  let { open = $bindable(false), ...rest }: ComponentProps<typeof LanguageChoice> = $props();
</script>

<Later bind:open load={() => import("./LanguageChoice.svelte")} {...rest} />
