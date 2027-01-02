<!-- The game Home leads with (public.html): its clip, what it is, who made it, what it plays with, and Play. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../../lib/ui/Icon.svelte";
  import SignInAskCard, { signInAtFirstSign } from "../../../lib/ui/SignInAskCard.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { page } from "$app/state";
  import { pickPublicWords } from "../../../lib/words/public/index.ts";
  import LinkButton from "../LinkButton.svelte";
  import PickClip from "./PickClip.svelte";
  import type { HomePick } from "./picks.ts";

  let { pick, signedIn = false, why }: { pick: HomePick; signedIn?: boolean; why?: string } = $props();
  const words = getWords(),
    w = pickPublicWords(words.locale).home;
  const terms = $derived(page.data.beta?.home.terms ?? w.terms);
  let ask = $state(false);
  // For a visitor, Play's card comes at the first move on the page.
  $effect(() => {
    if (!signedIn && !beta) return signInAtFirstSign();
  });

  const play = $derived(resolve("/play/[slug]", { slug: pick.slug }));
  /** While Ruken is invite only Play would end at a sign-in that a visitor can't pass, so the way in is the main button. */
  const beta = $derived(signedIn ? null : page.data.beta);
  const back = $derived("next=" + encodeURIComponent(play));
  // In the game page's own words, which always name the gamepad.
  const plays = $derived(
    new Intl.ListFormat(words.locale, { style: "narrow" }).format([
      words.gamePage.gamepad,
      ...(pick.controls.includes("touch") ? [words.gamePage.touch] : []),
      ...(pick.controls.includes("keyboard_mouse") ? [words.gamePage.keyboard] : []),
    ]),
  );

  // The link works by itself: a member plays, and the server sends a visitor to sign in. A visitor's plain press asks here first.
  function press(event: MouseEvent & { currentTarget: HTMLElement }) {
    if (signedIn || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // WebKit gives a pressed link no focus, and the card gives the focus back to what had it.
    event.currentTarget.focus({ preventScroll: true });
    ask = true;
  }
</script>

<section data-pick={pick.slug}>
  <h2>{pick.today ? w.today : w.pick}</h2>
  <div class="game">
    <div class="clip"><PickClip clip={pick.clip} shape={pick.shape} name={pick.name} /></div>
    <div class="info">
      <h3>{pick.name}</h3>
      <p class="line">{pick.line}</p>
      {#if pick.maker}<p class="by">
          {#if pick.makerAt}<a href={resolve("/[handle=at]", { handle: pick.makerAt })}>{w.by(pick.maker)}</a>
          {:else}{w.by(pick.maker)}{/if}
        </p>{/if}
      {#if beta}
        <div class="ways">
          {#if !page.data.waiting}<LinkButton look="main" href="{resolve('/sign-up')}?{back}" data-pad-first="">
              {beta.join}
            </LinkButton>{/if}
          <LinkButton
            look={page.data.waiting ? "main" : "line"}
            href={resolve("/feed")}
            data-pad-first={page.data.waiting ? "" : undefined}
          >
            {w.watch}
          </LinkButton>
        </div>
      {:else}
        <LinkButton look="main" href={play} data-pad-first="" onclick={press}>
          <Icon name="play" filled />{w.play}
        </LinkButton>
      {/if}
      <p class="quiet">{w.playsWith(plays)}</p>
      {#if !signedIn}<p class="quiet">{terms}</p>{/if}
    </div>
    {#if why}
      <div class="why">
        <b>{w.whyTitle}</b>
        <p>{why}</p>
        <span>{w.whyBy}</span>
      </div>
    {/if}
    {#if pick.stills.length}
      <div class="stills">
        {#each pick.stills as { src, alt } (src)}<img {src} {alt} loading="lazy" />{/each}
      </div>
    {/if}
  </div>
</section>
{#if !signedIn && !beta}<SignInAskCard
    bind:open={ask}
    line={w.terms}
    onsignin={() => location.assign(`/sign-in?${back}`)}
    onmake={() => location.assign(`/sign-up?${back}`)}
  />{/if}

<style>
  .ways {
    display: grid;
    gap: var(--space-3);
  }
  h2,
  h3 {
    margin: 0;
    font: var(--weight-text) 2rem / 1.12 var(--font-display);
    text-wrap: balance;
  }
  h2 {
    margin-bottom: var(--space-5);
  }
  h3 {
    font-size: 2.5rem;
    line-height: 1.05;
  }
  p {
    margin: 0;
    text-wrap: pretty;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  .by,
  .quiet {
    color: var(--sage);
  }
  .by a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    color: inherit;
    text-decoration: none;
  }
  .game {
    display: grid;
    gap: var(--space-4) var(--space-6);
  }
  .game > * {
    min-width: 0;
  }
  .info {
    display: grid;
    align-content: start;
    gap: var(--space-3);
  }
  .info > :global(a) {
    min-height: 4rem;
    margin-block: var(--space-1);
    font-size: 1.375rem;
  }
  .why {
    display: grid;
    align-content: start;
    gap: var(--space-3);
    padding: var(--space-5);
    border-radius: var(--radius-button);
    background: var(--pay-light);
    color: var(--felt);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  .why p {
    font: var(--weight-text) 1.3125rem / 1.38 var(--font-display);
  }
  .stills {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4);
  }
  img {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--radius-field);
    background: var(--felt-deep);
  }

  @media (min-width: 30rem) and (orientation: landscape) {
    .game {
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    }
    .clip,
    .stills {
      grid-column: 1;
    }
    .info,
    .why {
      grid-column: 2;
    }
    .clip,
    .info {
      grid-row: 1;
    }
    .stills,
    .why {
      grid-row: 2;
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .game {
      grid-template-columns: minmax(0, 1fr) min(21.25rem, 40%);
    }
  }
  /* A phone or a short window: who made it goes beside the name, or on one line under it, so Play is on the first screen. */
  @media (max-width: 37.5rem) and (orientation: portrait),
    (max-width: 29.99rem),
    (max-height: 41.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h2 {
      margin-bottom: var(--space-2);
      font-size: 1.625rem;
    }
    h3 {
      font-size: 1.875rem;
    }
    .info {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: var(--space-2) var(--space-3);
    }
    h3 {
      order: -2;
    }
    .by {
      order: -1;
    }
    .info > :global(a),
    .info > p:not(.by) {
      flex: 0 0 100%;
    }
    .info > :global(a) {
      min-height: var(--target);
      margin-block: 0;
      font-size: 1.1875rem;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .stills {
      display: none;
    }
  }
</style>
