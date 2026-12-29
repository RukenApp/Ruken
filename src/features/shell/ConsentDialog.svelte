<!-- Game Pass modal sheet. Like Card, the native modal scopes both Tab and pad navigation. -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import CookiesNotice from "../../lib/ui/CookiesNotice.svelte";
  import Dim from "../../lib/ui/Dim.svelte";
  import { consentCookie, consentValue, readConsent, type Choices } from "./consent.ts";
  import LanguagePicker from "./LanguagePicker.svelte";

  let { errors = false, onsaved, onwhole }: {
    /** "Finds what breaks" as it was saved. It stands when the card opens again to ask about the other switch, which starts off. */
    errors?: boolean; onsaved: (choices: Choices) => void; onwhole: () => void;
  } = $props();
  let dialog: HTMLDialogElement;
  let notice: CookiesNotice;
  let language = $state(false);
  let switchedOn = $state(untrack(() => errors));
  let view = $state<"choices" | "keep">("choices");
  let now = $state<"rest" | "saving" | "failed">("rest");

  let active = false;
  function recover() {
    if (active && dialog?.isConnected && !dialog.open) dialog.showModal();
  }

  onMount(() => {
    active = true;
    dialog.showModal();
    dialog.focus();
    return () => { active = false; dialog?.close(); };
  });

  async function save({ breaks, likes }: { breaks: boolean; likes: boolean }) {
    now = "saving";
    await tick();
    const choices = { errors: breaks, analytics: likes };
    const value = consentValue(choices, new Date());
    try {
      document.cookie = consentCookie(value, location.protocol === "https:");
      const saved = readConsent(undefined, document.cookie);
      if (saved.day && saved.errors === breaks && saved.analytics === likes) {
        active = false;
        dialog.close();
        onsaved(choices);
        return;
      }
    } catch {
      // A denied write must not start either service.
    }
    now = "failed";
  }

  function cancel(event: Event) {
    event.preventDefault();
    if (view === "keep") void notice.turn("choices");
  }
</script>

<Dim />
<dialog tabindex="-1" bind:this={dialog} aria-labelledby="rk-cookies-title" oncancel={cancel} onclose={recover}>
  <CookiesNotice bind:this={notice} bind:breaks={switchedOn} bind:view {now} onsave={save} {onwhole} onlanguage={() => (language = true)} />
</dialog>
<LanguagePicker bind:open={language} />

<style>
  dialog { inset-block: var(--window-top) 0; border: 0; padding: 0; width: min(var(--card-width-upright), 100% - var(--space-6)); max-height: calc(100dvh - var(--space-5) - var(--window-top)); background: transparent; border-radius: var(--radius-card); }
  dialog:focus { outline: none; box-shadow: none; }
  dialog::backdrop { background: transparent; }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    dialog { width: min(var(--card-width-sideways), 100% - var(--space-5)); }
  }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    dialog { inset: auto 0 0; margin: 0; width: 100%; max-width: 100%; }
    dialog, dialog :global(.notice) { border-bottom-left-radius: var(--radius-none); border-bottom-right-radius: var(--radius-none); }
  }
</style>
