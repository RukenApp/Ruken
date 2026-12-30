<script lang="ts">
  import { untrack } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import SignInAskCard from "../lib/ui/SignInAskCard.svelte";
  import Toast from "../lib/ui/Toast.svelte";
  import type { pageCommands } from "./page-actions.svelte.ts";

  let { commands }: { commands: ReturnType<typeof pageCommands> } = $props();
  $effect.pre(() => {
    const current = commands;
    untrack(current.resume);
    return current.leave;
  });
  function account(path: "/sign-in" | "/sign-up") {
    void goto(resolve(commands.account(path)));
  }
</script>

{#if commands.asking}
  <SignInAskCard
    open
    onclose={commands.cancel}
    onsignin={() => account("/sign-in")}
    onmake={() => account("/sign-up")}
  />
{/if}
{#key commands.notice}
  {#if commands.notice}<Toast {...commands.notice} />{/if}
{/key}
