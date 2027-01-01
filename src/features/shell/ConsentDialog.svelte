<!-- The cookies notice on a page (public.html #home.notice): a small card that the page can be read and pressed beside. On the
     feed and a game's page it sits under the top row, clear of Play and the caption, and elsewhere at the bottom. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import CookiesNotice from "../../lib/ui/CookiesNotice.svelte";
  import { consentCookie, consentValue, readConsent, type Choices } from "./consent.ts";
  import LanguagePicker from "./LanguagePicker.svelte";

  let {
    errors = false,
    at = "corner",
    room = $bindable(0),
    onsaved,
    onwhole,
  }: {
    /** "Finds what breaks" as it was saved. It stands when the card opens again to ask about the other switch, which starts off. */
    errors?: boolean;
    /** The corner of a public page, over the app's menu, or under the top row. */
    at?: "corner" | "menu" | "top";
    /** How tall the card is, for the page to keep clear of. */
    room?: number;
    onsaved: (choices: Choices) => void;
    onwhole: () => void;
  } = $props();
  let notice: CookiesNotice;
  let language = $state(false);
  let switchedOn = $state(untrack(() => errors));
  // Whoever answered before is asked about one switch alone, so they see both as they stand.
  let view = $state<"ask" | "choices" | "keep">(untrack(() => (errors ? "choices" : "ask")));
  let now = $state<"rest" | "saving" | "failed">("rest");

  async function save({ breaks, likes }: { breaks: boolean; likes: boolean }) {
    now = "saving";
    await tick();
    const choices = { errors: breaks, analytics: likes };
    try {
      document.cookie = consentCookie(consentValue(choices, new Date()), location.protocol === "https:");
      const saved = readConsent(undefined, document.cookie);
      if (saved.day && saved.errors === breaks && saved.analytics === likes) return onsaved(saved);
    } catch {
      // A denied write must not start either service.
    }
    // A no needs nothing kept to be true, so a browser that keeps no cookies isn't asked again on this visit.
    if (!breaks && !likes) return onsaved(choices);
    now = "failed";
    view = "choices";
  }
</script>

<!-- Escape goes back one view. -->
<div
  class="beside"
  data-at={at}
  bind:offsetHeight={room}
  role="dialog"
  tabindex="-1"
  aria-labelledby="rk-cookies-title"
  onkeydown={event => {
    if (event.key !== "Escape" || view === "ask") return;
    event.preventDefault();
    void notice.turn(view === "keep" ? "choices" : "ask");
  }}
>
  <CookiesNotice
    bind:this={notice}
    bind:breaks={switchedOn}
    bind:view
    {now}
    onsave={save}
    {onwhole}
    onlanguage={() => (language = true)}
  />
</div>
<LanguagePicker bind:open={language} />

<style>
  .beside {
    position: fixed;
    z-index: var(--layer-menu);
    right: var(--space-5);
    bottom: var(--space-5);
    width: min(var(--notice-width), 100% - 2 * var(--space-5));
  }
  .beside:focus {
    outline: none;
    box-shadow: none;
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
    .beside {
      right: var(--space-2);
      bottom: var(--space-2);
      width: calc(100% - 2 * var(--space-2));
    }
  }
  /* Its longer views scroll inside it, clear of the top row and the menu. */
  .beside:not([data-at="corner"]) {
    --notice-clear: calc(var(--top-row-height) + var(--menu-clear));
  }
  .beside[data-at="menu"] {
    bottom: calc(var(--menu-clear) + var(--space-2));
  }
  .beside[data-at="top"] {
    top: calc(var(--top-row-height) + var(--space-2));
    bottom: auto;
  }
</style>
