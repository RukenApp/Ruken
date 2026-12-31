<!-- Asks someone who joined before the Terms were finished to agree to them. Reference: Xbox Game Pass's standalone decision card, as LockedPage
     draws it. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickAgreeWords } from "../../lib/words/agree/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let { failed = false }: { /** The last press didn't save. */ failed?: boolean } = $props();
  const words = getWords(),
    w = pickAgreeWords(words.locale);
  let language = $state(false);
</script>

<svelte:head><title>{w.title}</title></svelte:head>

<div class="agree rk-solid" data-agree data-state={failed ? "failed" : "ready"}>
  <section>
    <header><b>{words.wordmark.name}</b><LanguageButton current onclick={() => (language = true)} /></header>
    <h1>{w.title}</h1>
    <p>{w.line}</p>
    <p class="links">
      <a href={resolve("/(public)/terms")} target="_blank" rel="noopener">{w.terms}</a>
      <a href={resolve("/(public)/privacy")} target="_blank" rel="noopener">{w.privacy}</a>
    </p>
    <form method="post">
      <Button type="submit" wide data-pad-first="">{w.yes}</Button>
      {#if failed}<FieldError text={w.failed} />{/if}
    </form>
    <p class="no">{w.no} <a href={resolve("/settings")}>{w.settings}</a></p>
  </section>
</div>
<LanguagePicker bind:open={language} />

<style>
  .agree {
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
  form {
    display: grid;
    gap: var(--space-2);
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  p {
    font-size: var(--text-md);
    line-height: var(--line-text);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-5);
  }
  .no {
    color: var(--sage);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-4);
      gap: var(--space-3);
    }
  }
</style>
