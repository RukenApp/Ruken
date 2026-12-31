<!-- Xbox Game Pass, studio.html#home and #home.newmem -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import creatorArt from "./art/creator.svg?no-inline";
  import makerArt from "./art/maker.svg?no-inline";
  import "./studio.css";

  let {
    visit = (path: string) => location.assign(path),
    count,
    name,
    picture = null,
    inboxCount = 0,
    money,
    creator,
    looks = false,
    studios = null,
    notices = null,
  }: {
    /** They only see numbers in the studio they work in. */ looks?: boolean;
    /** The way to their studios, already written. None for someone on no team. */ studios?: string | null;
    inboxCount?: number;
    visit?: (path: string) => void;
    count: number | null;
    name?: string;
    /** Of their newest game that is out. */ picture?: string | null;
    /** The way to Money and what is under it, already written. None for someone it doesn't open for. */
    money?: { title: string; line: string } | null;
    /** The way to what Ruken emails them about, already written. None for someone it isn't for. */
    notices?: { title: string; line: string } | null;
    /** The same for the Creator studio, with what waits there for a check, and what someone with nothing there yet can do first. */
    creator?: {
      title: string;
      line: string;
      waiting: { count: number; words: string } | null;
      post?: string | null;
      link?: string | null;
    } | null;
  } = $props();
  const { studio: w, inbox } = pickMakerWords(getWords().locale);
  const adds = $derived(!count && !looks);
</script>

{#snippet news(n: number, words: string)}<span class="count">{n}</span> {words}{/snippet}

<RoomTop />
<section
  id="home"
  class="studio rooms rk-solid"
  class:newmem={count === 0}
  class:signedout={count === null}
  data-state={count === null ? "signed-out" : count ? "ready" : "new"}
>
  <h1>{w.title}</h1>
  <div class="doors" class:one={!creator}>
    <div class="panel door" data-door="maker">
      <img class="art" src={picture ?? makerArt} alt="" />
      <div class="says">
        <h2><a class="whole" href={resolve("/make")}>{w.maker}</a></h2>
        <p class="hint">{count || studios ? name + " · " + w.count(count ?? 0) : w.invite}</p>
      </div>
      {#if inboxCount > 0}<a class="news" href={resolve("/make/inbox")}>{@render news(inboxCount, inbox.fresh)}</a>{/if}
      {#if adds || studios}
        <div class="first">
          {#if adds}<Button wide onclick={() => visit("/make")}><Icon name="plus" />{w.add}</Button>{/if}
          {#if studios}<a class="act" href={resolve("/studio/switch")}>{studios}</a>{/if}
        </div>
      {/if}
      {#if !adds}<span class="go"><Icon name="next" /></span>{/if}
    </div>
    {#if creator}
      <div class="panel door" data-door="creator" data-creator="tile">
        <span class="art"><img src={creatorArt} alt="" /><span class="badge"><Icon name="camera" /></span></span>
        <div class="says">
          <h2><a class="whole" href={resolve("/studio/creator")}>{creator.title}</a></h2>
          {#if creator.line}<p class="hint">{creator.line}</p>{/if}
        </div>
        {#if creator.waiting}<p class="news">{@render news(creator.waiting.count, creator.waiting.words)}</p>{/if}
        {#if creator.post || creator.link}
          <div class="first">
            {#if creator.post}<a class="act main big" href={resolve("/studio/creator/post")}>
                <Icon name="camera" />{creator.post}
              </a>{/if}
            {#if creator.link}<a class="act big" href={resolve("/studio/creator/streams")}>
                <Icon name="live" />{creator.link}
              </a>{/if}
          </div>
        {:else}<span class="go"><Icon name="next" /></span>{/if}
      </div>
    {/if}
  </div>
  {#if money}
    <a class="panel tile" href={resolve("/studio/money")} data-money="row">
      <Icon name="coin" /><span class="group"><b>{money.title}</b><span class="hint">{money.line}</span></span><Icon
        name="next"
        size="small"
      />
    </a>
  {/if}
  {#if notices}
    <a class="panel tile" href={resolve("/studio/notices")} data-notices="row">
      <Icon name="bell" /><span class="group"><b>{notices.title}</b><span class="hint">{notices.line}</span></span><Icon
        name="next"
        size="small"
      />
    </a>
  {/if}
</section>

<style>
  .doors {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--space-4);
  }
  .doors.one {
    grid-template-columns: minmax(0, 1fr);
  }
  .door {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--space-3);
    padding: var(--space-4);
  }
  .door:hover {
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  .art {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    object-fit: cover;
    border-radius: var(--radius-field);
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .badge {
    position: absolute;
    inset: auto auto var(--space-3) var(--space-3);
    display: grid;
    place-items: center;
    width: var(--target-small);
    height: var(--target-small);
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--pay-light);
  }
  .says {
    display: grid;
    gap: var(--space-1);
    padding-inline: var(--space-1);
  }
  .studio .says h2 {
    font-size: var(--title-md);
  }
  /* The whole tile leads where its name does. What else can be pressed lies over it. */
  .studio a.whole {
    color: var(--chalk);
    font: inherit;
    text-decoration: none;
  }
  .whole::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: var(--radius-tile);
  }
  .news {
    display: flex;
    align-items: center;
    justify-self: start;
    gap: var(--space-2);
    min-height: var(--target-small);
    padding-inline: var(--space-1);
    color: var(--sage);
    font-weight: var(--weight-strong);
  }
  .studio a.news {
    position: relative;
    z-index: 1;
    color: var(--sage);
    text-decoration: none;
  }
  a.news:hover {
    color: var(--chalk);
  }
  .count {
    display: inline-grid;
    place-items: center;
    min-width: var(--space-6);
    height: var(--space-6);
    padding-inline: var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--pay-light);
    color: var(--felt-deep);
    font-size: var(--text-sm);
    line-height: 1;
  }
  .first {
    position: relative;
    z-index: 1;
    display: grid;
    gap: var(--space-2);
    margin-top: auto;
  }
  .go {
    position: absolute;
    inset: auto var(--space-5) var(--space-5) auto;
    color: var(--sage);
    pointer-events: none;
  }
  .door:has(> .first) > .go {
    display: none;
  }
  @media (min-width: 37.5625rem) {
    /* Alone, it lies on its side, so its picture isn't as tall as the screen. */
    .doors.one > .door {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      column-gap: var(--space-5);
    }
    .doors.one .art {
      grid-row: 1 / span 3;
    }
    .doors.one .first {
      align-self: end;
    }
  }
  @media (orientation: portrait) {
    .doors {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .doors {
      gap: var(--space-3);
    }
    .door {
      grid-template-columns: 6.5rem minmax(0, 1fr);
      padding: var(--space-3);
    }
    .art {
      aspect-ratio: 1;
    }
    .badge {
      inset: auto auto var(--space-2) var(--space-2);
    }
    .says {
      align-content: start;
      padding: 0 var(--space-6) 0 0;
    }
    .studio .says h2 {
      font-size: var(--text-xl);
    }
    .news,
    .first {
      grid-column: 1 / -1;
    }
    .go {
      inset: var(--space-5) var(--space-4) auto auto;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .doors:not(.one) .art {
      aspect-ratio: 21 / 9;
    }
    .door {
      gap: var(--space-2);
      padding: var(--space-3);
    }
  }
</style>
