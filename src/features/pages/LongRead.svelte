<!-- A page to read (spec slice 1, criterion 11; reference: Linktree's plain reading pages, as site.html draws Privacy
     and Cookies): the title and the day it changed, "The short version" first, then each part under its heading. The
     chips jump to each part; on a computer they sit in a column beside the text, elsewhere in a row above it. A part
     can hold more than words (the Cookies page's switches) through `more`. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import { tick, type Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { pickSiteWords } from "../../lib/words/site/index.ts";
  import EmailLink from "./contact/EmailLink.svelte";
  import type { Part } from "./long-read.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    lang,
    title,
    changed,
    intro,
    short,
    parts,
    more,
    draft,
  }: {
    /** The language of the words handed in. The page's own few words are in it too, so a page is all in one. */
    lang: string;
    title: string;
    /** The day the page last changed, already written the person's way. */
    changed: string;
    intro?: string;
    short: readonly string[];
    parts: readonly Part[];
    draft?: string;
    /** What a part holds beyond its words, by the part's id. */
    more?: Snippet<[string]>;
  } = $props();

  // svelte-ignore state_referenced_locally
  const words = pickSiteWords(lang);
  const SHORT = "short";
  const chips = $derived([
    { value: SHORT, label: words.longRead.shortVersion },
    ...parts.filter(part => part.inContents !== false).map(part => ({ value: part.id, label: part.title })),
  ]);
  let picked = $state<string[]>([SHORT]);
  // On a phone the chips fold shut behind "On this page", so the title comes first (site.html, phone).
  let open = $state(false);

  // A chip jumps to its part and moves the focus there, so the keyboard and a screen reader carry on from it. On a
  // phone the chips fold shut first, and the jump waits until they have: folding after it would pull the page up by
  // the panel's height, and WebKit, which keeps no scroll anchor, would leave the part's heading above the screen.
  function jump(id: string): void {
    const target = document.getElementById(id);
    if (target === null) return;
    open = false;
    void tick().then(() => {
      target.scrollIntoView({ block: "start" });
      giveFocus(target, { preventScroll: true });
    });
  }
</script>

<div class="long-read" {lang} data-state="ready">
  <nav class="jump" class:open aria-label={words.longRead.onThisPage} data-state={open ? "open" : "shut"}>
    <b class="jump-title">{words.longRead.onThisPage}</b>
    <span class="fold">
      <Button variant="plain" wide aria-expanded={open} onclick={() => (open = !open)}>
        <span class="fold-words">{words.longRead.onThisPage}</span><Icon name={open ? "up" : "down"} />
      </Button>
    </span>
    <div class="chips"><Chips {chips} bind:value={picked} onpick={jump} label={words.longRead.onThisPage} /></div>
  </nav>
  <article class="doc">
    <h1>{title}</h1>
    <span class="changed">{words.longRead.changed(changed)}</span>
    {#if draft}<p class="draft"><Icon name="info" /><span>{draft}</span></p>{/if}
    <section class="short" id={SHORT} tabindex="-1" aria-labelledby="short-title">
      <h2 id="short-title">{words.longRead.shortVersion}</h2>
      <ul>
        {#each short as line (line)}<li><Icon name="check" /><span>{line}</span></li>{/each}
      </ul>
    </section>
    {#if intro}<p>{intro}</p>{/if}
    {#each parts as part (part.id)}
      <section class="part" aria-labelledby="{part.id}-title">
        <h2 id={part.id} tabindex="-1"><span id="{part.id}-title">{part.title}</span></h2>
        {#if part.text}<p>{part.text}</p>{/if}
        {#if part.bullets}
          <ul class="bullets">
            {#each part.bullets as line (line)}<li>{line}</li>{/each}
          </ul>
        {/if}
        {#if part.after}<p>{part.after}</p>{/if}
        {#if part.items}
          <dl>
            {#each part.items as item (item.name)}
              <div>
                <dt>{item.name}</dt>
                <dd>{item.purpose} {item.duration}</dd>
              </div>
            {/each}
          </dl>
        {/if}
        {#each part.links ?? [] as link (link.href)}<a href={resolve(link.href as PathnameWithSearchOrHash)}>
            {link.label}
          </a>{/each}
        {#if part.email}<EmailLink />{/if}
        {#if more}{@render more(part.id)}{/if}
      </section>
    {/each}
  </article>
</div>

<style>
  .bullets {
    padding-inline-start: var(--space-5);
    list-style: disc;
  }
  .bullets li {
    display: list-item;
  }
  dl {
    margin: 0;
    display: grid;
    gap: var(--space-3);
  }
  dt {
    overflow-wrap: anywhere;
    font-weight: var(--weight-strong);
  }
  a {
    display: flex;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
  }
  .long-read {
    overflow-wrap: break-word;
    grid-template-columns: minmax(0, 1fr);
    display: grid;
    gap: var(--space-5);
    width: min(var(--reading-width), 100%);
    padding: var(--space-3) 0 var(--space-7);
  }
  .jump {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  .jump-title {
    padding-inline: var(--space-3);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    color: var(--sage);
  }
  .jump :global(.rk-chips) {
    flex-direction: column;
    gap: var(--space-1);
  }
  .jump :global(.rk-chip) {
    justify-content: flex-start;
    min-height: var(--target);
    padding: 0 var(--space-3);
    background: none;
    text-align: left;
    white-space: normal;
  }
  .jump :global(.rk-chip[data-state="on"]) {
    background: var(--felt);
    color: var(--pay-light);
  }
  .fold {
    display: none;
  }
  .fold :global(.button) {
    justify-content: space-between;
  }
  .fold-words {
    flex: 1;
    text-align: left;
  }
  /* A phone held upright: one folded row, opened by a press. */
  @media (max-width: 37.5rem) {
    .jump {
      padding: var(--space-1) var(--space-2);
    }
    .jump-title {
      display: none;
    }
    .fold {
      display: block;
    }
    .jump:not(.open) .chips {
      display: none;
    }
  }
  .doc {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    min-width: 0;
    max-width: 46rem;
  }
  h1 {
    margin: 0;
    font: var(--weight-text) var(--title-lg) / var(--line-tight) var(--font-display);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
    scroll-margin-top: calc(var(--top-row-height) + var(--space-3));
  }
  h2:focus,
  .short:focus {
    outline: none;
    box-shadow: none;
  }
  .changed {
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    color: var(--sage);
  }
  .draft {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--wash);
    color: var(--pay-light);
  }
  .short {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-5);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
    scroll-margin-top: calc(var(--top-row-height) + var(--space-3));
  }
  .short h2 {
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    align-items: start;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  li > :global(.icon) {
    color: var(--pay-light);
  }
  .part {
    display: grid;
    gap: var(--space-3);
    margin-top: var(--space-2);
  }
  @media (max-width: 37.5rem) {
    /* Russian's one word for privacy is wider than a phone at the full size. */
    h1:lang(ru) {
      font-size: var(--title-md);
    }
  }
  @media (max-width: 15rem) {
    h1 {
      font-size: var(--title-md);
    }
    h2 {
      font-size: var(--text-lg);
    }
    .fold :global(.button) {
      padding-inline: var(--space-1);
    }
    .draft {
      flex-direction: column;
      align-items: start;
      padding: var(--space-3);
    }
    .short {
      padding: var(--space-3);
    }
    .short li {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-1);
    }
  }
  p,
  dd {
    margin: 0;
    font: var(--weight-text) var(--text-md) / 1.6 var(--font-text);
    color: var(--chalk);
  }
  /* Wider than a phone held upright: the chips stand in a column beside the text and stay in view while it scrolls;
     on a phone on its side the column is narrower and scrolls away with the page. */
  @media (min-width: 37.5625rem) {
    .long-read {
      grid-template-columns: 16.25rem minmax(0, 1fr);
      gap: var(--space-6);
      align-items: start;
    }
    .jump {
      max-height: calc(100dvh - var(--top-row-height) - var(--space-6));
      overflow-y: auto;
      position: sticky;
      top: calc(var(--top-row-height) + var(--space-3));
    }
  }
  @media (min-width: 37.5625rem) and (max-height: 31.25rem) and (orientation: landscape) {
    .long-read {
      grid-template-columns: 13.75rem minmax(0, 1fr);
      gap: var(--space-5);
    }
    .jump {
      max-height: none;
      position: static;
    }
  }
</style>
