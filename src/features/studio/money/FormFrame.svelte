<!-- Linktree, studio.html#addpay: the provider's own form, inside our page -->
<script lang="ts">
  import Button from "../../../lib/ui/Button.svelte";
  import Skeleton from "../../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
  import { FORM_DONE } from "./form.ts";

  let {
    url,
    title,
    ondone,
    onclose,
    ondown,
  }: {
    /** From the server, and from nowhere else. */ url: string;
    title: string;
    /** The form came back to a page of ours. */ ondone: () => void;
    onclose: () => void;
    /** Nothing came in time. */ ondown: () => void;
  } = $props();
  const { add } = pickMoneyPageWords(getWords().locale);
  /** A frame says that it loaded also when it couldn't, but one that hangs says nothing. */
  const MOST_MS = 20_000;
  /** It may do all a form needs, but not take our page away. What else the real one asks for is settled with its adapter. */
  const MAY = "allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";
  let frame = $state<HTMLIFrameElement>(),
    ready = $state(false);
  $effect(() => {
    if (ready) return;
    const late = setTimeout(ondown, MOST_MS);
    return () => clearTimeout(late);
  });
  function loaded() {
    ready = true;
    try {
      if (frame?.contentWindow?.location.pathname === FORM_DONE) ondone();
    } catch {
      /* The provider's own page, which nobody else may read. */
    }
  }
</script>

<div class="form" data-state={ready ? "ready" : "loading"}>
  <iframe
    bind:this={frame}
    src={url}
    {title}
    onload={loaded}
    referrerpolicy="strict-origin"
    allow="camera"
    sandbox={MAY}
    data-no-pad=""
  ></iframe>
  {#if !ready}<div class="wait"><Skeleton /></div>{/if}
</div>
<p class="hint">{add.noPad}</p>
<Button variant="quiet" data-pad-back="" onclick={onclose}>{add.close}</Button>

<style>
  .form {
    position: relative;
    height: max(24rem, 60dvh);
    overflow: hidden;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  /* Only for someone with a gamepad in their hands. */
  :global(:root:not([data-pad="on"])) p {
    display: none;
  }
  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }
  .wait {
    position: absolute;
    inset: 0;
    padding: var(--space-5);
    background: var(--felt-raised);
  }
</style>
