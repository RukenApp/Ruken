<!-- A field with the gamepad keyboard up, as the pad's bottom button brings it (PAD_TYPE): the story opens it as that
     press does, so the keyboard's two layouts can be seen; the pad tests start with it closed. Not part of the library. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import PhoneField from "../lib/ui/PhoneField.svelte";
  import TextField from "../lib/ui/TextField.svelte";
  import { PAD_TYPE } from "../lib/pad/pad-focus.ts";

  let { numbers = false, start = "" }: { numbers?: boolean; start?: string } = $props();
  let value = $state(untrack(() => start));
  let box: HTMLElement | undefined = $state();

  $effect(() => {
    const field = box?.querySelector("input");
    if (!field) return;
    // Once every part of the page has drawn and the keyboard listens, as a press comes after a page has drawn.
    void tick().then(() => {
      field.focus();
      dispatchEvent(new CustomEvent(PAD_TYPE, { detail: field }));
    });
  });
</script>

<div class="demo" bind:this={box} data-state={numbers ? "numbers" : "letters"}>
  {#if numbers}<PhoneField bind:value />{:else}<TextField label="Name your game" bind:value />{/if}
</div>

<style>
  .demo {
    display: grid;
    width: 100%;
    max-width: var(--card-width-upright);
  }
</style>
