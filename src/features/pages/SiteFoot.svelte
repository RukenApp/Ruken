<!-- Linktree's grouped links, following the landing footer in site.html. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import Wordmark from "../../lib/ui/Wordmark.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSiteWords } from "../../lib/words/site/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let { helpHome = false }: { helpHome?: boolean } = $props();
  const foot = pickSiteWords(getWords().locale).foot;
  let language = $state(false);
</script>

<footer data-state="ready">
  <Wordmark />
  <nav aria-label={foot.players}>
    <b>{foot.players}</b>
    <a href={resolve("/feed")}>{foot.play}</a>
    <a href={resolve("/join")}>{foot.join}</a>
    {#if helpHome}<span aria-current="page">{foot.help}</span>{:else}<a href={resolve("/help")}>{foot.help}</a>{/if}
  </nav>
  <nav aria-label={foot.makers}>
    <b>{foot.makers}</b>
    <a href={resolve("/make")}>{foot.add}</a>
    <a href={resolve("/help/topic/[topic=topic]", { topic: "making" })}>{foot.makerHelp}</a>
    <a href={resolve("/legal/maker-agreement")}>{foot.agreement}</a>
  </nav>
  <nav aria-label={foot.smallPrint}>
    <b>{foot.smallPrint}</b>
    <a href={resolve("/terms")}>{foot.terms}</a>
    <a href={resolve("/privacy")}>{foot.privacy}</a>
    <a href={resolve("/cookies")}>{foot.cookies}</a>
  </nav>
  <LanguageButton current onclick={() => (language = true)} />
  <small>{foot.closing}</small>
</footer>
<LanguagePicker bind:open={language} />

<style>
  footer {
    display: grid; grid-template-columns: 1.2fr repeat(3, minmax(0, 1fr)) auto;
    align-items: start; justify-items: start; gap: var(--space-5);
    width: min(var(--page-width), 100%); margin: var(--target) auto 0;
    border-top: var(--thin-line) solid var(--wash); padding: var(--space-6) 0 var(--space-7);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  nav { display: grid; gap: var(--line); }
  b { font-weight: var(--weight-strong); margin-bottom: var(--space-1); }
  a, span { display: flex; align-items: center; min-height: var(--target-small); color: var(--sage); text-decoration: none; }
  a:hover, a:focus-visible { color: var(--chalk); }
  small { grid-column: 1 / -1; color: var(--sage); font-size: var(--text-sm); }
  @media (max-width: 56.25rem) {
    footer { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    footer :global(.wordmark) { grid-column: 1 / -1; }
  }
  @media (max-width: 37.5rem) {
    footer { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    nav:last-of-type, footer :global(.lang) { grid-column: 1 / -1; }
  }
</style>
