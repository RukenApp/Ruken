<!-- Linktree links and Xbox Game Pass cards in the approved site.html order. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../../lib/words/joining/index.ts";
  import { pickSiteWords } from "../../../lib/words/site/index.ts";
  import PageHead from "../PageHead.svelte";
  import SiteFoot from "../SiteFoot.svelte";
  import LandingHero from "./LandingHero.svelte";
  import LandingBand from "./LandingBand.svelte";
  import LandingCard from "./LandingCard.svelte";
  import type { Poster } from "./wall.ts";
  import playing from "./art/friends-playing.png";
  import making from "./art/friends-making.png";
  import feed from "./art/feed.jpg";
  import maker from "./art/maker-page.jpg";

  let { posters, signedIn, rate }: { posters: Poster[]; signedIn: boolean; rate?: number } = $props();
  // Vite resolves the asset against the preview host in the browser. Keep the same canonical image after hydration.
  const preview = new URL(playing, "https://ruken.io/").pathname;
  const { locale } = getWords(),
    join = pickJoiningWords(locale);
  const { landing: w, foot } = pickSiteWords(locale);
</script>

<PageHead title={w.title} description={w.intro} path="/" image={preview} />
<div class="landing" data-state="ready">
  <LandingHero {posters} {signedIn} />
  <div class="pair">
    <LandingCard id="players" />
    <LandingCard id="makers" {rate} />
  </div>
  <div id="price">
    <LandingBand title={w.price}>
      <div class="panel pair">
        <div class="plan">
          <strong>{join.zero}</strong>
          <span>{join.beta}</span>
          <p>{join.price}</p>
          <a class="primary" href={resolve("/join")}>{page.data.beta?.join ?? foot.join}</a>
        </div>
        <ul>
          {#each w.benefits as point (point)}<li>{point}</li>{/each}
        </ul>
      </div>
    </LandingBand>
  </div>
  <LandingBand title={w.how}>
    <ol>
      {#each w.steps as step (step.title)}
        <li class="panel">
          <h3>{step.title}</h3>
          <p>{step.detail}</p>
        </li>
      {/each}
    </ol>
  </LandingBand>
  <LandingBand title={w.safety} label={w.players.label} picture={feed}>
    <p>{w.safe}</p>
    <ul>
      {#each w.protections as point (point)}<li>{point}</li>{/each}
    </ul>
    <a class="primary" href={resolve("/feed")}>{foot.play}</a>
  </LandingBand>
  <LandingBand title={w.page} label={w.makers.label} picture={maker} flip>
    <p>{w.pageIntro}</p>
    <a href={resolve("/make/page")}>{w.makePage}</a>
  </LandingBand>
  <div class="pair pay">
    <LandingBand title={w.pay} label={w.makers.label}>
      <p>{w.formula}</p>
      <p>{w.dates}</p>
      <a href={resolve("/(public)/legal/maker-agreement")}>{w.read}</a>
    </LandingBand>
    <div class="panel splits">
      <strong>{w.extra}</strong>
      <div class="bar extra"><span>{w.share}</span><span>{w.rest}</span></div>
      <strong>{w.member}</strong>
      <div class="bar"><span>{w.half}</span><span>{w.runs}</span></div>
      <small>{w.fees}</small>
    </div>
  </div>
  <div class="pair">
    {#each [true, false] as play (play)}
      <a class="closing" href={play ? resolve("/feed") : resolve("/make")}>
        <img src={play ? playing : making} alt="" width="1200" height="675" loading="lazy" />
        <h2>{play ? w.play : w.made}</h2>
        <span class="primary">{play ? foot.play : foot.add}</span>
      </a>
    {/each}
  </div>
  <LandingBand title={w.open}>
    <p>{w.code}</p>
    <a href={w.github} rel="external">{w.seeCode}</a>
  </LandingBand>
  <SiteFoot />
</div>

<style>
  .landing {
    width: min(var(--page-width), 100% - 2 * var(--edge));
    margin: auto;
    color: var(--chalk);
    font: var(--weight-text) var(--text-md)/var(--line-text) var(--font-text);
  }
  .landing > :global(section),
  .landing > .pair,
  #price {
    margin-top: var(--target-big);
  }
  .landing :global(h2),
  h3 {
    margin: 0;
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
  h3 {
    font-size: var(--title-sm);
  }
  .landing :global(p:not(.plate p)) {
    margin: 0;
    color: var(--sage);
    max-width: var(--talk-width);
  }
  .landing :global(b) {
    color: var(--pay-light);
  }
  .landing :global(a:not(header a, .news, .primary, .closing, footer a)) {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  .landing :global(.primary) {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    min-height: var(--target);
    padding-inline: var(--space-5);
    border-radius: var(--radius-button);
    background: var(--pay);
    color: var(--chalk);
    font-weight: var(--weight-strong);
    text-decoration: none;
  }
  .pair,
  ol {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
    width: 100%;
  }
  .landing :global(.panel) {
    padding: var(--space-6);
    gap: var(--space-4);
    background: var(--felt-raised);
    border-radius: var(--menu-radius);
  }
  .landing :global(ul),
  ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .landing :global(ul) {
    display: grid;
    align-content: center;
    gap: var(--space-3);
  }
  .landing :global(ul li) {
    display: flex;
    gap: var(--space-3);
  }
  .landing :global(ul li)::before {
    content: "";
    flex: none;
    width: var(--space-3);
    height: var(--space-3);
    margin-top: var(--space-2);
    background: var(--pay-light);
    border-radius: var(--radius-chip);
  }
  .plan,
  ol li,
  .splits {
    display: grid;
    gap: var(--space-2);
    align-content: start;
  }
  .plan {
    justify-items: start;
  }
  .plan strong {
    font: var(--weight-text) var(--title-lg)/1 var(--font-display);
    color: var(--pay-light);
  }
  ol {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    counter-reset: step;
  }
  ol li::before {
    counter-increment: step;
    content: counter(step);
    display: grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    background: var(--felt);
    color: var(--pay-light);
    border-radius: var(--radius-field);
    font-size: var(--title-sm);
  }
  .pay {
    align-items: center;
  }
  .bar {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-radius: var(--radius-chip);
    overflow: hidden;
  }
  .extra {
    grid-template-columns: 7fr 3fr;
  }
  .bar span {
    display: grid;
    place-items: center;
    text-align: center;
    background: var(--felt);
    padding: var(--space-3);
  }
  .bar span:first-child {
    background: var(--pay-light);
    color: var(--felt);
  }
  .closing {
    display: grid;
    position: relative;
    isolation: isolate;
    gap: var(--space-3);
    justify-items: start;
    align-content: end;
    padding: var(--space-5);
    min-height: var(--crop-size);
    border-radius: var(--menu-radius);
    overflow: hidden;
    text-decoration: none;
    color: var(--chalk);
  }
  .closing img,
  .closing::before {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    z-index: -2;
  }
  .closing::before {
    content: "";
    z-index: -1;
    background: linear-gradient(transparent, var(--felt-deep));
  }
  @media (max-width: 48rem) {
    .pair,
    ol {
      grid-template-columns: 1fr;
    }
    .landing :global(.panel) {
      padding: var(--space-5);
    }
  }
</style>
