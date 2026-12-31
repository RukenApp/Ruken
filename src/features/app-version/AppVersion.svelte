<!-- In the computer app: "A new version is ready", which can wait, and "This version is too old", which takes the whole window with nothing
     to close (site.html #newver.byhand, #oldver.byhand). Both lead to Get the apps in the person's own browser. Reference: Xbox app. -->
<script lang="ts" module>
  /** Not now lasts until Ruken next opens or loads anew. Nothing about it is written down on their computer. */
  const said = $state({ later: false });
</script>

<script lang="ts">
  import { getContext } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import MessagePage from "../../lib/ui/MessagePage.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { inApp } from "../../lib/in-app.ts";
  import { pickAppWords } from "../../lib/words/app/index.ts";
  import { FRAME, type FrameContext } from "../shell/connection.ts";
  import { behind, showsOn, type Behind } from "./version.ts";

  let { path, under = path, what = behind(inApp()) }: { path: string; under?: string; what?: Behind } = $props();
  const w = pickAppWords(getWords().locale);
  const frame = getContext<FrameContext>(FRAME);

  const shows = $derived(!hides("apps") && showsOn(path, what, under));

  const notNow = () => {
    said.later = true;
  };
  /** The app opens another window's address in the person's own browser. */
  const openSite = () => {
    window.open(resolve("/(public)/apps"), "_blank", "noopener");
  };

  /** A browser lets a second Escape close a dialog whatever its page says. This one opens again. */
  function whole(dialog: HTMLDialogElement) {
    const open = () => {
      if (dialog.isConnected && !dialog.open) dialog.showModal();
    };
    open();
    dialog.focus();
    dialog.addEventListener("close", open);
    return () => {
      dialog.removeEventListener("close", open);
      dialog.close();
    };
  }
</script>

{#if shows && what === "too old"}
  <dialog
    class="whole"
    tabindex="-1"
    aria-label={w.tooOld.title}
    data-app-version="too old"
    oncancel={event => event.preventDefault()}
    {@attach whole}
  >
    <MessagePage
      icon="dl"
      title={w.tooOld.title}
      line={w.tooOld.line}
      action={w.openSite}
      actionIcon="dl"
      onaction={openSite}
    />
  </dialog>
{:else if shows && !said.later}
  <Card open title={w.newer.title} onlanguage={frame.language} onclose={notNow}>
    <p data-app-version="newer">{w.newer.line}</p>
    {#snippet actions()}
      <Button wide onclick={openSite} data-pad-first=""><Icon name="dl" />{w.openSite}</Button>
      <Button wide variant="quiet" onclick={notNow}>{w.newer.later}</Button>
    {/snippet}
  </Card>
{/if}

<style>
  .whole {
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: var(--pg-bg);
  }
  .whole:focus {
    outline: none;
    box-shadow: none;
  }
</style>
