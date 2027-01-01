<!-- The one page of someone on the wait list (sheets.html #waiting): that they are on it, how they hear, and the way back to the clips, out, or
     to delete the account. Reference: Xbox Game Pass's standalone decision card, as HeldPage draws it. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickInviteWords } from "../../lib/words/invites/index.ts";
  import { pickSiteWords } from "../../lib/words/site/index.ts";
  import { together } from "../../lib/words/together.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import HeldDelete from "./HeldDelete.svelte";

  let {
    name,
    byEmail,
    date,
  }: {
    /** Null until they have picked one. */ name: string | null;
    /** They hear by email. */ byEmail: boolean;
    /** When the account would be gone. */ date: Date;
  } = $props();
  const words = getWords(),
    w = pickInviteWords(words.locale).waiting;
  let language = $state(false);
</script>

<svelte:head><title>{w.title}</title></svelte:head>

<div class="waiting rk-solid" data-waiting data-state="ready">
  <section>
    <header><b>{words.wordmark.name}</b><LanguageButton current onclick={() => (language = true)} /></header>
    <h1>{w.title}</h1>
    <p>{together(name && w.thanks(name), w.few, byEmail ? w.email : w.phone)}</p>
    <p>{together(w.still, w.now)}</p>
    <div class="actions">
      <Button wide data-pad-first="" onclick={() => goto(resolve("/feed"))}>{words.gettingIn.clips}</Button>
      <form method="post" action="/sign-out">
        <Button type="submit" wide variant="quiet">{pickSiteWords(words.locale).held.signOut}</Button>
      </form>
      <HeldDelete {date} maker={false} onlanguage={() => (language = true)} />
    </div>
  </section>
</div>
<LanguagePicker bind:open={language} />

<style>
  .waiting {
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
  @media (min-width: 30rem) and (orientation: landscape), (min-width: 37.5625rem) {
    .waiting {
      padding-top: calc(2 * var(--space-3));
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-4);
      gap: var(--space-3);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .waiting {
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
  @media (max-height: 21.25rem) and (min-width: 30rem) and (orientation: landscape) {
    section {
      gap: var(--space-2);
    }
  }
</style>
