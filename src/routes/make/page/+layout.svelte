<script lang="ts">
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();
</script>

<!-- They can go to another studio in another tab. What is on this page is then read again, so nothing typed for one is saved to the other. -->
{#key data.as}{@render children()}{/key}
