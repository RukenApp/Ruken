<!-- Linktree, studio.html#addpay: the provider's own form, inside our page -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Skeleton from "../../../lib/ui/Skeleton.svelte";
  import { FORM_DONE } from "./form.ts";

  let { url, title, close, ondone, onclose, ondown }: {
    /** From the server, and from nowhere else. */ url: string;
    title: string; close: string;
    /** The form came back to a page of ours. */ ondone: () => void;
    onclose: () => void; /** Nothing came in time. */ ondown: () => void;
  } = $props();
  /** A frame says that it loaded also when it couldn't, but one that hangs says nothing. */
  const MOST_MS = 20_000;
  /** It may do all a form needs, but not take our page away. What else the real one asks for is settled with its adapter. */
  const MAY = "allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";
  let frame = $state<HTMLIFrameElement>(), ready = $state(false);
  $effect(() => {
    if (ready) return;
    const late = setTimeout(ondown, MOST_MS);
    return () => clearTimeout(late);
  });
  function loaded() {
    ready = true;
    try {
      if (frame?.contentWindow?.location.pathname === FORM_DONE) ondone();
    } catch { /* The provider's own page, which nobody else may read. */ }
  }
  function key(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
    event.preventDefault();
    onclose();
  }
</script>

<svelte:window onkeydown={key} />

<div class="form" data-state={ready ? "ready" : "loading"}>
  <iframe bind:this={frame} src={url} {title} onload={loaded} referrerpolicy="strict-origin" allow="camera" sandbox={MAY}></iframe>
  {#if !ready}<div class="wait"><Skeleton /></div>{/if}
</div>
<Button variant="quiet" data-pad-back="" onclick={onclose}>{close}</Button>

<style>
  .form { position: relative; height: max(24rem, 60dvh); overflow: hidden; border-radius: var(--radius-tile); background: var(--felt-raised); }
  iframe { width: 100%; height: 100%; border: 0; }
  .wait { position: absolute; inset: 0; padding: var(--space-5); background: var(--felt-raised); }
</style>
