<!-- Why a maker would put a game on Ruken, and how (public.html #makers): one calm column. Reference: Linktree. -->
<script lang="ts">
  import { page } from "$app/state";
  import { getWords } from "../../../lib/ui/words.ts";
  import { hides } from "../../../lib/ui/hides.ts";
  import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
  import { aiLooksFirst } from "../check.ts";
  import Close from "../Close.svelte";
  import type { MenuLink } from "../frame/menu.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import PlayNote from "../PlayNote.svelte";
  import Steps from "../Steps.svelte";
  import Ticks from "../Ticks.svelte";
  import computer from "./art/feed-computer.jpg";
  import phone from "./art/feed-phone.jpg";
  import type { SentBackNotes } from "./notes.ts";

  let {
    notes,
    aiFirst = aiLooksFirst,
    fans = false,
  }: {
    notes: SentBackNotes;
    aiFirst?: boolean;
    /** Makers have links that bring them fans. */ fans?: boolean;
  } = $props();
  const { makers: w, looks } = pickMakerPagesWords(getWords().locale);
  const look = $derived(aiFirst ? looks.ai : looks.person);
  const beta = $derived(page.data.beta);
  const steps = $derived([
    beta ? { title: beta.join, detail: beta.ask } : w.join,
    w.add,
    w.try,
    { title: w.wait.title, detail: `${look} ${w.wait.detail}` },
    w.out,
  ]);
  /** How to send a game made with each, by its name, which is the same in every language. */
  const guides: Record<string, MenuLink["href"]> = {
    "Three.js": "/help/web-game",
    PixiJS: "/help/web-game",
    Godot: "/help/godot",
    Unity: "/help/unity",
    Unreal: "/help/unreal",
    GameMaker: "/help/gamemaker",
    Bevy: "/help/bevy",
  };
  const start: MenuLink[] = [
    { label: w.send, href: "/make" },
    { label: w.guide, href: "/help/get-your-game-on-ruken" },
  ];
</script>

<div class="read" data-state="ready">
  <PageTop title={w.headline} line={w.intro} ways={start} />
  <div>
    <Idea title={w.decides} text={`${look} ${w.note}`} way={{ label: w.choose, href: "/how-we-choose" }}>
      <PlayNote title={w.noteTitle} text={notes.breaks} />
    </Idea>
    <Idea title={w.tools} text={w.anyTools}>
      <ul>
        {#each w.engines.filter(one => one !== "Unreal" || !hides("unreal")) as engine (engine)}
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- Every one is a full address, and links.test.ts checks them. -->
          <li><a href={guides[engine]}>{engine}</a></li>
        {/each}
      </ul>
    </Idea>
    <Idea title={w.yours} text={w.keep} />
    <Idea title={w.find} text={w.feed}>
      <div class="feeds">
        <img src={computer} alt={w.computer} width="1120" height="700" loading="lazy" />
        <img src={phone} alt={w.phone} width="585" height="1266" loading="lazy" />
      </div>
      <p class="quiet">{w.pictures}</p>
    </Idea>
    {#if !hides("store")}<Idea title={w.paid} way={{ label: w.seePaid, href: "/how-makers-are-paid" }}>
        <Ticks lines={w.ways} />
        <p>{w.fees}</p>
        {#if fans}<p>{w.fan}</p>{/if}
      </Idea>{/if}
    <Idea title={w.how}><Steps {steps} /></Idea>
  </div>
  <Close title={w.close} ways={start} />
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
  }
  p {
    margin: 0;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: pretty;
  }
  .quiet {
    color: var(--sage);
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    margin: 0;
    padding: 0;
    list-style: none;
    gap: var(--space-1) 1.625rem;
    font: var(--weight-text) 1.75rem / 1.35 var(--font-display);
  }
  li a {
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    color: var(--pay-light);
    text-decoration-thickness: var(--thin-line);
    text-underline-offset: var(--space-1);
  }
  /* Each picture's own shape, so both stand the same height. */
  .feeds {
    display: grid;
    grid-template-columns: 1440fr 416fr;
    gap: 0.875rem;
    width: 100%;
  }
  img {
    display: block;
    width: 100%;
    height: auto;
    border: var(--thin-line) solid var(--site-line);
    border-radius: var(--radius-small);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    ul {
      gap: var(--space-1) 1.25rem;
      font-size: 1.4375rem;
    }
    .feeds {
      grid-template-columns: minmax(0, 1fr);
    }
    img + img {
      width: 72%;
      justify-self: center;
    }
  }
</style>
