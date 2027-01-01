<!-- The one page of someone under 18 while Ruken is 18+: that nothing is deleted, when the account opens, and the way to take their details, out, or
     to delete the account. Reference: Xbox Game Pass's standalone decision card, as HeldPage draws it. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickLockedWords } from "../../lib/words/locked/index.ts";
  import { pickSiteWords } from "../../lib/words/site/index.ts";
  import { together } from "../../lib/words/together.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { LastPay } from "../money/money.browser.ts";
  import HeldDelete from "./HeldDelete.svelte";

  let {
    opens,
    leaving,
  }: {
    /** Their 18th birthday. Null when their age isn't known. */ opens: Date | null;
    /** What "Delete my account" says first. */ leaving: { date: Date; maker: boolean; lastPay?: LastPay | null };
  } = $props();
  const words = getWords(),
    w = pickLockedWords(words.locale);
  let language = $state(false);
  // The day is kept with no time or place, so it is read as it was written.
  const day = $derived(
    opens && new Intl.DateTimeFormat(words.locale, { timeZone: "UTC", dateStyle: "long" }).format(opens),
  );
</script>

<svelte:head><title>{w.title}</title></svelte:head>

<div class="locked rk-solid" data-locked data-state="ready">
  <section>
    <header><b>{words.wordmark.name}</b><LanguageButton current onclick={() => (language = true)} /></header>
    <h1>{w.title}</h1>
    <p>{together(w.kept, day && w.opens(day))}</p>
    <div class="actions">
      <!-- A file, so the browser asks for it itself. -->
      <form action="/locked/details" data-sveltekit-reload>
        <Button type="submit" wide data-pad-first="">{w.download}</Button>
      </form>
      <form method="post" action="/sign-out">
        <Button type="submit" wide variant="quiet">{pickSiteWords(words.locale).held.signOut}</Button>
      </form>
      <HeldDelete {...leaving} onlanguage={() => (language = true)} />
    </div>
  </section>
</div>
<LanguagePicker bind:open={language} />

<style>
  .locked {
    min-height: 100dvh;
    display: grid;
    place-items: start center;
    background: var(--felt);
    overflow-wrap: anywhere;
  }
  section {
    display: grid;
    gap: var(--space-4);
    width: min(100%, var(--card-width-upright));
    padding: var(--space-6);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    color: var(--sage);
  }
  h1,
  p,
  form {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  p {
    font-size: var(--text-md);
    line-height: var(--line-text);
  }
  .actions {
    display: grid;
    gap: var(--space-3);
  }
  @media (orientation: landscape), (min-width: 37.5625rem) {
    .locked {
      padding-top: calc(2 * var(--space-3));
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-4);
      gap: var(--space-3);
    }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) and (min-width: 30rem) {
    .locked {
      padding-top: 0;
    }
    section {
      width: min(100%, var(--card-width-sideways));
      padding: var(--space-2) var(--space-5);
    }
    .actions {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  /* A short phone on its side still shows every button. */
  @media (max-height: 21.25rem) and (orientation: landscape) and (min-width: 30rem) {
    section {
      gap: var(--space-2);
    }
  }
</style>
