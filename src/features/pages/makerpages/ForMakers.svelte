<!-- Why a maker would put a game on Ruken, and how (public.html #makers): one calm column. Reference: Linktree. -->
<script lang="ts">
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
  const steps = $derived([w.join, w.add, w.try, { title: w.wait.title, detail: `${look} ${w.wait.detail}` }, w.out]);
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
        {#each w.engines.filter(one => one !== "Unreal" || !hides("unreal")) as engine (engine)}<li>{engine}</li>{/each}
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
    color: var(--pay-light);
    font: var(--weight-text) 1.75rem / 1.35 var(--font-display);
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
