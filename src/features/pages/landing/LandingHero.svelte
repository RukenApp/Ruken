<!-- Linktree navigation above the Game Pass wall. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import LanguageButton from "../../../lib/ui/LanguageButton.svelte";
  import Wordmark from "../../../lib/ui/Wordmark.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../../lib/words/joining/index.ts";
  import { pickSiteWords } from "../../../lib/words/site/index.ts";
  import { together } from "../../../lib/words/together.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import Wall from "./Wall.svelte";
  import type { Poster } from "./wall.ts";

  let { posters, signedIn }: { posters: Poster[]; signedIn: boolean } = $props();
  const words = getWords();
  const { landing: w, foot } = pickSiteWords(words.locale);
  let language = $state(false);
</script>

<div class="opening">
  {#if posters.length}
    <!-- Reuse the same files behind the plate. Only the actual wall takes focus. -->
    <div class="backdrop" aria-hidden="true">
      {#each posters as game (game.slug)}
        <span style:background-image={"url(" + JSON.stringify(game.src) + ")"}></span>
      {/each}
    </div>
  {/if}
  <header>
    <a class="skip" href="#start" aria-label={w.skip}><Wordmark /></a>
    <a class="way" href="#players">{w.players.label}</a>
    <a class="way" href="#makers">{w.makers.label}</a>
    <LanguageButton current onclick={() => (language = true)} />
    <a class="corner" href={signedIn ? resolve("/feed") : resolve("/sign-in")}>{signedIn ? w.back : w.signIn}</a>
  </header>
  <LanguagePicker bind:open={language} />
  <section class="hero">
    <div class="copy">
      <div class="plate">
        <h1 elementtiming="hero">{w.headline}<br />{w.anywhere}</h1>
        <p>{w.intro}</p>
        <p>{together(w.download, pickJoiningWords(words.locale).beta)}</p>
      </div>
      <a class="primary" id="start" data-pad-first="" href={resolve("/feed")}><Icon name="play" />{foot.play}</a>
      <a class="news" href={resolve("/(public)/help/[article=article]", { article: "get-your-game-on-ruken" })}>
        {w.news}<Icon name="next" size="small" />
      </a>
    </div>
    <Wall {posters} />
  </section>
</div>

<style>
  .opening {
    position: relative;
    isolation: isolate;
  }
  .backdrop {
    position: absolute;
    inset: 0 calc((100% - 100vw) / 2);
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
  }
  .backdrop::after {
    content: "";
    position: absolute;
    inset: 0;
    background: linear-gradient(90deg, var(--felt), transparent), linear-gradient(0deg, var(--felt), transparent 35%);
  }
  .backdrop {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    grid-auto-rows: 60%;
    gap: var(--space-4);
  }
  .backdrop span {
    transform: rotate(-4deg) scale(0.95);
    background-size: cover;
    background-position: center;
    border-radius: var(--radius-tile);
    opacity: 0.38;
  }
  .backdrop span:nth-child(even) {
    translate: 0 -15%;
  }
  .plate {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-5);
    background: var(--felt);
    border-radius: var(--radius-button);
  }
  .way {
    padding-inline: var(--space-3);
    background: var(--felt);
    border-radius: var(--radius-field);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-height: var(--top-row-height);
  }
  .skip {
    margin-right: auto;
  }
  header a,
  .news {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    color: var(--chalk);
    text-decoration: none;
    font-weight: var(--weight-strong);
  }
  .news,
  .corner {
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-small);
    background: var(--felt-raised);
  }
  .hero {
    display: grid;
    grid-template-columns: 1.35fr 1fr;
    gap: var(--space-5);
    align-items: center;
    min-height: calc(100svh - var(--top-row-height));
  }
  .copy {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }
  h1 {
    font: var(--weight-text) min(5.3vw, calc(var(--title-lg) * 1.7))/1.05 var(--font-display);
    margin: 0;
  }
  .plate p {
    margin: 0;
    color: var(--chalk);
    font-size: var(--text-lg);
    max-width: var(--card-width-upright);
  }
  @media (max-width: 48rem) {
    .way,
    header :global(.lang .word) {
      display: none;
    }
    .plate {
      padding: var(--space-4);
    }
    header :global(.lang) {
      padding: 0;
    }
    header {
      gap: var(--space-2);
    }
    .corner {
      padding-inline: var(--space-3);
    }
    .hero {
      grid-template-columns: 1fr;
      padding-block: var(--space-5);
    }
    h1 {
      font-size: min(9vw, var(--title-lg));
    }
    .plate p {
      font-size: var(--text-md);
    }
  }
  @media (max-height: 38rem) {
    .hero {
      padding-block: var(--space-2);
      align-items: start;
    }
    .copy {
      gap: var(--space-2);
    }
    .plate {
      padding: var(--space-3);
      gap: var(--space-1);
    }
    h1 {
      font-size: var(--title-md);
    }
    .plate p {
      font-size: var(--text-sm);
    }
    header {
      min-height: var(--menu-item);
    }
  }
</style>
