<!-- Ruken's front page (public.html): what Ruken is, the game picked for today, Ruken's own games that are coming, and
     what it costs. The public pages' frame goes round it. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import GameTile from "../../../lib/ui/GameTile.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { page } from "$app/state";
  import { pickPublicWords } from "../../../lib/words/public/index.ts";
  import type { RukenGameTile } from "../../games/games.ts";
  import { aiLooksFirst } from "../check.ts";
  import LinkButton from "../LinkButton.svelte";
  import PickedGame from "./PickedGame.svelte";
  import type { HomePick } from "./picks.ts";

  const { locale } = getWords(),
    w = pickPublicWords(locale).home;
  // What it costs now is said another way while Ruken is invite only.
  const cost = $derived(w.cost.parts.map((part, i) => ({ ...part, ...(i === 0 && page.data.beta?.home.cost) })));
  let {
    pick,
    games,
    choose,
    makers,
    signedIn = false,
    ai = aiLooksFirst,
    why,
  }: {
    /** Null when no game can be shown now. */
    pick: HomePick | null;
    /** Ruken's own games. */
    games: RukenGameTile[];
    /** The addresses of How we choose and For makers. */
    choose: string;
    makers: string;
    signedIn?: boolean;
    ai?: boolean;
    /** For the catalogue: a note in place of the owner's. */
    why?: string;
  } = $props();
  const note = $derived(why ?? (pick ? w.why[pick.slug] : undefined));

  const box = $derived(signedIn ? undefined : page.data.beta?.box);

  const drawings = import.meta.glob<string>("./art/*-wide.svg", { eager: true, query: "?url", import: "default" });
</script>

<div class="home" data-home data-state={pick ? "game" : "none"}>
  <header>
    <h1 elementtiming="hero">{w.headline}<br />{w.anywhere}</h1>
    <div class="say">
      <p class="big">{w.played}</p>
      <p class="none">{w.none}</p>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The caller supplies the full address. -->
      <a class="go" href={choose}>{w.choose}<Icon name="next" size="small" /></a>
    </div>
    {#if !pick}<LinkButton look="main" href={resolve("/feed")} data-pad-first="">
        <Icon name="play" filled />{w.watch}
      </LinkButton>{/if}
  </header>

  {#if pick}<PickedGame {pick} {signedIn} why={note} />{/if}

  <section class="good">
    <h2>{w.good}</h2>
    <div>
      <p>{ai ? w.check.ai : w.check.person}</p>
      <div class="links">
        <LinkButton href={choose}>{w.choose}</LinkButton><LinkButton href={makers}>{w.send}</LinkButton>
      </div>
    </div>
  </section>

  <section>
    <h2>{w.soon.title}</h2>
    <p>{w.soon.line}</p>
    <ul class="wall">
      {#each games as { id, name, kinds } (id)}
        <li>
          <GameTile {name} line={w.own[id]} kinds={kinds.join(", ")} mark={{ kind: "soon", word: w.soon.mark }}>
            {#snippet picture()}<img src={drawings[`./art/${id}-wide.svg`]} alt="" loading="lazy" />{/snippet}
          </GameTile>
        </li>
      {/each}
    </ul>
  </section>

  {#if !hides("store")}<section>
      <h2>{w.cost.title}</h2>
      <div class="cost">
        {#each cost as { when, price, line } (when)}<div>
            <small>{when}</small><b>{price}</b>
            <p>{line}</p>
          </div>{/each}
      </div>
    </section>{/if}

  {#if !hides("apps")}<section class="getapps">
      <div>
        <h2>{w.apps.title}</h2>
        <p>{w.apps.line}</p>
      </div>
      <LinkButton href={resolve("/(public)/apps")}>{w.apps.title}</LinkButton>
    </section>{/if}

  <section class="promises" aria-label={w.promises.label}>
    {#each w.promises.list as { title, line } (title)}<div>
        <b>{title}</b>
        <p>{line}</p>
      </div>{/each}
  </section>

  <!-- Someone who read this far on a phone would have to go back up, or into the menu, for the way in. -->
  {#if box}
    <section class="getapps">
      <div>
        <h2>{box.title}</h2>
        <p>{box.line}</p>
      </div>
      <LinkButton look="main" href={box.href}>{box.button}</LinkButton>
    </section>
  {/if}
</div>

<style>
  .home {
    display: grid;
    gap: var(--site-gap);
    overflow-wrap: anywhere;
  }
  .home > :global(*) {
    min-width: 0;
  }
  h1,
  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: var(--weight-text);
    text-wrap: balance;
  }
  h1 {
    font-size: 2.8rem;
    line-height: 1.04;
  }
  h2 {
    font-size: 2rem;
    line-height: 1.12;
  }
  p {
    margin: 0;
    text-wrap: pretty;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  h2 + p {
    margin-top: var(--space-2);
  }

  header {
    display: grid;
    grid-template-columns: minmax(0, 1fr) min(21.25rem, 40%);
    gap: var(--space-5) var(--space-6);
    align-items: end;
  }
  header > :global(a) {
    justify-self: start;
    min-height: 4rem;
    font-size: 1.375rem;
  }
  .say {
    display: grid;
    justify-items: start;
    gap: var(--space-1);
  }
  .big {
    text-wrap: balance;
    font: var(--weight-text) 1.625rem / 1.18 var(--font-display);
  }
  .go {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-underline-offset: var(--space-1);
  }

  .good {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    align-items: center;
    gap: var(--space-5) var(--space-7);
    padding: var(--space-7);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  .good > div {
    display: grid;
    gap: var(--space-5);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }

  .wall {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-6) var(--space-4);
    margin: var(--space-5) 0 0;
    padding: 0;
    list-style: none;
  }

  .cost {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-top: var(--space-5);
  }
  .cost > div {
    display: grid;
    align-content: start;
    gap: var(--space-2);
    padding: var(--space-1) var(--space-5);
    border-left: var(--thin-line) solid var(--site-line);
  }
  .cost > div:first-child {
    padding-left: 0;
    border: 0;
  }
  small {
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .cost b {
    font: var(--weight-text) 1.75rem / var(--line-tight) var(--font-display);
  }

  .getapps {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-5);
  }

  .promises {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-5);
    padding-top: var(--space-6);
    border-top: var(--thin-line) solid var(--site-line);
  }
  .promises b {
    font: var(--weight-strong) 1.125rem / var(--line-text) var(--font-text);
  }

  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    h1 {
      font-size: 3.25rem;
    }
    .wall {
      gap: var(--space-7) var(--space-5);
    }
    .promises {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  /* A phone or a short window: the picked game's Play has to be on the first screen, so its section comes sooner. */
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 41.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h1 {
      font-size: 2.125rem;
    }
    h2 {
      font-size: 1.625rem;
    }
    header {
      margin-bottom: calc(var(--space-5) - var(--site-gap));
      gap: var(--space-3) var(--space-5);
      align-items: start;
    }
    header > :global(a) {
      min-height: var(--target);
      font-size: 1.1875rem;
    }
    .big {
      font-size: 1.25rem;
    }
  }
  /* An upright tablet's three prices stand close together, and each keeps to one line. */
  @media (min-width: 37.5625rem) and (max-width: 62.49rem) and (orientation: portrait) {
    .cost b {
      font-size: 1.5rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .go {
      display: none;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    header,
    .good,
    .cost {
      grid-template-columns: minmax(0, 1fr);
    }
    .good {
      padding: var(--space-6) var(--space-5);
      border-radius: var(--menu-radius);
    }
    .links > :global(a),
    .getapps > :global(a),
    header > :global(a) {
      width: 100%;
    }
    .wall {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5) var(--space-3);
    }
    .cost > div,
    .cost > div:first-child {
      padding: var(--space-4) 0;
      border: 0;
      border-top: var(--thin-line) solid var(--site-line);
    }
    .cost > div:first-child {
      padding-top: 0;
      border: 0;
    }
    .promises {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
    }
  }
  /* A short phone has no room for these above Play. The page says both again further down. */
  @media (max-width: 37.5rem) and (max-height: 46rem) and (orientation: portrait) {
    .none,
    .go {
      display: none;
    }
  }
  /* Longer words take a line more, so they are smaller where Play would go off the first screen. */
  @media (max-width: 37.5rem) and (max-height: 46rem) and (orientation: portrait),
    (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    header:not(:lang(en)) {
      gap: var(--space-2) var(--space-5);
      margin-bottom: calc(var(--space-4) - var(--site-gap));
    }
    h1:not(:lang(en)) {
      font-size: 1.625rem;
    }
    .big:not(:lang(en)) {
      font-size: var(--text-md);
    }
  }
</style>
