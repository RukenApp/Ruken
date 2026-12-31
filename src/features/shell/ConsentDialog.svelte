<!-- Game Pass modal sheet. Like Card, the native modal scopes both Tab and pad navigation. On a public page it is a small
     card in the corner instead (public.html #home.notice): the page can be read and pressed while it waits. -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import CookiesNotice from "../../lib/ui/CookiesNotice.svelte";
  import Dim from "../../lib/ui/Dim.svelte";
  import { consentCookie, consentValue, readConsent, type Choices } from "./consent.ts";
  import LanguagePicker from "./LanguagePicker.svelte";

  let {
    errors = false,
    beside = false,
    room = $bindable(0),
    onsaved,
    onwhole,
  }: {
    /** "Finds what breaks" as it was saved. It stands when the card opens again to ask about the other switch, which starts off. */
    errors?: boolean;
    /** In the corner, beside a page that stays open. */
    beside?: boolean;
    /** How tall the corner card is, for the page to keep clear of. */
    room?: number;
    onsaved: (choices: Choices) => void;
    onwhole: () => void;
  } = $props();
  let dialog = $state<HTMLDialogElement>();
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
    if (!dialog) return;
    active = true;
    dialog.showModal();
    dialog.focus();
    return () => {
      active = false;
      dialog?.close();
    };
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
        dialog?.close();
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

{#snippet card()}
  <CookiesNotice
    bind:this={notice}
    bind:breaks={switchedOn}
    bind:view
    {beside}
    {now}
    onsave={save}
    {onwhole}
    onlanguage={() => (language = true)}
  />
{/snippet}

{#if beside}
  <!-- Escape goes back from the list, as it does in the dialog. -->
  <div
    class="beside"
    bind:offsetHeight={room}
    role="dialog"
    tabindex="-1"
    aria-labelledby="rk-cookies-title"
    onkeydown={event => {
      if (event.key === "Escape") cancel(event);
    }}
  >
    {@render card()}
  </div>
{:else}
  <Dim />
  <dialog tabindex="-1" bind:this={dialog} aria-labelledby="rk-cookies-title" oncancel={cancel} onclose={recover}>
    {@render card()}
  </dialog>
{/if}
<LanguagePicker bind:open={language} />

<style>
  dialog {
    inset-block: var(--window-top) 0;
    border: 0;
    padding: 0;
    width: min(var(--card-width-upright), 100% - var(--space-6));
    max-height: calc(100dvh - var(--space-5) - var(--window-top));
    background: transparent;
    border-radius: var(--radius-card);
  }
  :is(dialog, .beside):focus {
    outline: none;
    box-shadow: none;
  }
  dialog::backdrop {
    background: transparent;
  }
  .beside {
    position: fixed;
    z-index: var(--layer-menu);
    right: var(--space-5);
    bottom: var(--space-5);
    width: min(var(--notice-width), 100% - 2 * var(--space-5));
  }
  /* The public pages' own menu opens over the card, so the card can't be reached until it closes. */
  :global(.page:has([data-public-frame][data-state="open"])) > .beside {
    visibility: hidden;
  }
  /* On a computer Home's Play is down the right side, so there the card takes the other corner, beside the menu. */
  @media (min-width: 62.5rem) {
    :global(.page:has([data-pick])) > .beside {
      right: auto;
      left: calc(var(--site-menu) + var(--space-3));
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    dialog {
      width: min(var(--card-width-sideways), 100% - var(--space-5));
    }
    .beside {
      right: var(--space-3);
      bottom: var(--space-3);
    }
  }
  /* On the shortest screens it is as wide as the page and lower, so the top row's buttons stay in reach. */
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
    .beside {
      width: calc(100% - 2 * var(--space-3));
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    dialog {
      inset: auto 0 0;
      margin: 0;
      width: 100%;
      max-width: 100%;
    }
    dialog,
    dialog :global(.notice) {
      border-bottom-left-radius: var(--radius-none);
      border-bottom-right-radius: var(--radius-none);
    }
    .beside {
      right: var(--space-2);
      bottom: var(--space-2);
      width: calc(100% - 2 * var(--space-2));
    }
  }
</style>
