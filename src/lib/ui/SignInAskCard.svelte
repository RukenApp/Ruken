<!-- "Sign in first" (components.md section 3): SignInAsk.svelte draws it. Its code comes with the press that opens it, or
     before that where the page asks for it early. If it can't come, the press goes on to signing in. -->
<script module lang="ts">
  import { ahead, atFirstSign } from "./ahead.ts";

  const load = () => import("./SignInAsk.svelte");
  const bring = () => void load().catch(() => {});
  /** For a page a signed-out person can press on: brings the card once the page is in, so a press works with no connection too. */
  export const signInAhead = () => ahead(bring);
  /** The same for a page most people only look at: the card comes at their first move, so the page itself brings less. */
  export const signInAtFirstSign = () => atFirstSign(bring);
</script>

<script lang="ts">
  import type { ComponentProps } from "svelte";
  import Later from "./Later.svelte";
  import type SignInAsk from "./SignInAsk.svelte";

  let { open = $bindable(false), ...rest }: ComponentProps<typeof SignInAsk> = $props();
</script>

<Later bind:open {load} instead={rest.onsignin} {...rest} />
