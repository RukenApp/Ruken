<!-- Instagram Reels, studio.html#c-clip -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import ClipPlayer from "../../../lib/ui/ClipPlayer.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import IconButton from "../../../lib/ui/IconButton.svelte";
  import ShareCard from "../../../lib/ui/ShareCard.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
  import { localeOf } from "../../../lib/words/format.ts";
  import { pickTalkWords } from "../../../lib/words/talks/index.ts";
  import type { OwnClipPage } from "../../creators/creators.browser.ts";
  import { LookAgainRoom } from "../../actions/actions.browser.ts";
  import { shareVia } from "../../feed/feed.browser.ts";
  import { brokeBy, hiddenLine, PILL, reasonOf, takeBack } from "./lines.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    clip,
    asOf,
    origin,
    onleave,
    sample,
  }: {
    clip: OwnClipPage;
    /** When the page was read. */ asOf: number;
    /** Where Ruken is, as a link starts. */ origin: string;
    /** The clip isn't there any more, and whether they just deleted it. */ onleave: (deleted: boolean) => void;
    /** For the catalogue. */ sample?: { failed?: boolean; sharing?: boolean; appeal?: string };
  } = $props();
  const { locale, common } = getWords(),
    words = pickCreatorsWords(locale),
    { clip: w } = words,
    { ago } = pickTalkWords(locale),
    counts = new Intl.NumberFormat(localeOf({ language: locale, country: "US" }));
  let playing = $state(false),
    busy = $state(false),
    failed = $state(untrack(() => !!sample?.failed)),
    sharing = $state(untrack(() => !!sample?.sharing)),
    frame = $state<HTMLElement>();
  const title = $derived(w.of(clip.game.name)),
    link = $derived(`${origin}/c/${clip.id}`),
    sentBack = $derived(clip.state === "sent-back");

  async function play() {
    playing = true;
    await tick();
    // The button that was pressed is gone. The sound is the first thing there is to press now.
    giveFocus(frame?.querySelector<HTMLElement>("button"));
  }
  async function remove() {
    if (busy) return;
    busy = true;
    failed = false;
    const answer = await takeBack("/api/creators/posts/" + clip.id);
    if (answer !== "failed") {
      onleave(answer === "done");
      return;
    }
    busy = false;
    failed = true;
  }
</script>

<RoomTop href="/studio/creator" label={words.home.clips} say={w.back} />
<section class="studio rooms rk-solid" data-plain data-creator="clip" data-post={clip.state} data-state="ready">
  <div class="two" class:wide={clip.wide}>
    <div class="frame" bind:this={frame}>
      {#if playing && clip.video}
        <ClipPlayer
          active={!sharing}
          contained
          controls
          fixedWide
          solidSound
          wide={clip.video}
          poster={clip.poster ?? undefined}
          label={title}
        />
      {:else if clip.poster}
        <img src={clip.poster} alt="" />
        {#if clip.video}<span class="press"><IconButton icon="play" label={w.play} onclick={play} /></span>{/if}
      {:else}
        <Icon name="camera" size="big" />
      {/if}
    </div>
    <div class="group words">
      <StatePill kind={PILL[clip.state]} word={words.state[clip.state]} />
      <h1>
        {#if clip.opens}<a href={resolve("/g/[slug]", { slug: clip.game.slug })}>{clip.game.name}</a>{:else}{clip.game
            .name}{/if}
      </h1>
      {#if clip.maker}
        {#if clip.opens && clip.maker.handle}<a
            class="by"
            href={resolve("/[handle=at]", { handle: "@" + clip.maker.handle })}
          >
            {w.by(clip.maker.name)}
          </a>{:else}<p class="hint">{w.by(clip.maker.name)}</p>{/if}
      {/if}
      {#if clip.says}<p class="quote">“{clip.says}”</p>{/if}
      {#if clip.state === "making" || clip.state === "waiting"}
        <p class="hint">
          {together(clip.sentAt && common.sentence(w.sent(ago(asOf - Date.parse(clip.sentAt)))), w.looks, w.tell)}
        </p>
      {:else if clip.state === "failed"}
        <p class="panel">{brokeBy(clip, words)}</p>
      {:else if clip.state === "hidden"}
        <p class="hint">{hiddenLine(clip, words)}</p>
      {:else if clip.state === "sent-back" || clip.state === "asked-again" || clip.state === "taken-down"}
        {@const { what, fix } = reasonOf(clip, words)}
        <div class="panel group">
          <h2>{clip.state === "taken-down" ? w.takenDown : w.sentBack}</h2>
          <p>{sentBack ? `${what} ${fix}` : what}</p>
        </div>
        {#if sentBack && clip.appealClip}
          {#key clip.appealClip}<LookAgainRoom
              kind="fan_clip"
              id={clip.appealClip}
              label={w.askAgain}
              sample={sample?.appeal}
            />{/key}
        {/if}
        {#if clip.state === "taken-down"}<LookAgainRoom kind="fan_clip" id={clip.id} />{/if}
        {#if clip.state === "asked-again"}<p class="hint">{w.tell}</p>{/if}
      {:else if clip.state === "shown"}
        <ul>
          <li>{w.watched(counts.format(clip.watched), clip.watched)}</li>
          <li>{w.tapped(counts.format(clip.played), clip.played)}</li>
          <li>{w.likes(counts.format(clip.likes), clip.likes)}</li>
        </ul>
      {/if}
      {#if failed}<p class="issue" role="alert">{w.notRemoved}</p>{/if}
      <div class="presses">
        {#if sentBack || clip.state === "failed" || clip.state === "draft"}
          <a class="again" href={resolve(`/studio/creator/post?post=${clip.id}`)}>
            <Icon name="film" size="small" />{clip.state === "draft" ? w.goOn : w.pickAnother}
          </a>
        {/if}
        {#if clip.state === "shown"}
          <a href={resolve("/c/[post=id]", { post: clip.id })}><Icon name="play" size="small" />{w.see}</a>
          <Button
            variant="quiet"
            onclick={() => {
              sharing = true;
            }}
          >
            <Icon name="share" size="small" />{w.share}
          </Button>
        {/if}
        <Button variant="remove" state={busy ? "busy" : "rest"} busyWord={w.remove} onclick={remove}>
          <Icon name="bin" size="small" />{w.remove}
        </Button>
      </div>
    </div>
  </div>
</section>

{#if sharing}
  <ShareCard
    open
    name={title}
    {link}
    linkAlone
    onclose={() => {
      sharing = false;
    }}
    onway={key => shareVia(key, title, link)}
  />
{/if}

<style>
  .studio a.again {
    padding: var(--space-3) var(--space-4);
    background: var(--pay);
    color: var(--chalk);
    border-radius: var(--radius-field);
    text-decoration: none;
    gap: var(--space-2);
  }
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
    align-items: start;
  }
  .frame {
    position: relative;
    display: grid;
    place-items: center;
    justify-self: center;
    overflow: hidden;
    width: 44%;
    aspect-ratio: 9 / 16;
    border-radius: var(--radius-drop);
    background: var(--felt-raised);
    color: var(--sage);
  }
  .wide .frame {
    width: 100%;
    aspect-ratio: 16 / 9;
  }
  .frame img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .press {
    position: relative;
    color: var(--chalk);
  }
  .words {
    justify-items: start;
    gap: var(--space-3);
  }
  /* A plain state has the page's own colour, so here it takes a panel's. */
  .words > :global(.pill.notFinished) {
    background: var(--felt-raised);
    color: var(--chalk);
  }
  .words .panel {
    width: 100%;
  }
  h1 a {
    color: var(--chalk);
    font-weight: inherit;
  }
  .quote {
    font-size: var(--text-lg);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ul:not(:lang(en)) {
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  }
  li {
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    font-weight: var(--weight-strong);
  }
  .presses {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-4);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    ul,
    ul:not(:lang(en)) {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
    }
    li {
      padding: var(--space-3) var(--space-4);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .presses {
      display: grid;
      width: 100%;
    }
    .presses > :global(*) {
      width: 100%;
      justify-content: center;
    }
  }
  @media (min-width: 43.75rem), (min-width: 30rem) and (orientation: landscape) {
    .two {
      grid-template-columns: minmax(0, 22.5rem) minmax(0, 1fr);
      gap: var(--space-6);
    }
    .two.wide {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
    .frame {
      width: 100%;
    }
  }
  /* A phone on its side: the whole clip fits under the top row. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .two:not(.wide) {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .two:not(.wide) .frame {
      width: auto;
      height: calc(100dvh - var(--top-row-height) - var(--space-5));
    }
  }
</style>
