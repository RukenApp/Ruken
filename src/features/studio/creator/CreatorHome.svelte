<!-- Xbox Game Pass, studio.html#c-home -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
  import { localeOf } from "../../../lib/words/format.ts";
  import type { CreatorStudio, LeftChannel, Place } from "../../creators/creators.browser.ts";
  import { lineOf, PILL, takeBack } from "./lines.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    studio,
    streams = null,
    deleted = false,
    stays = false,
  }: {
    /** Their channels, while anyone may link one. The ones left over from then are in `studio.left`. */
    streams?: {
      channels: Record<Place, { name: string; gone: boolean } | null>;
      /** None of their streams show. */ stopped: boolean;
      adult: boolean;
    } | null;
    studio: CreatorStudio;
    /** They come from the page of a clip that they just deleted. */ deleted?: boolean;
    /** For the catalogue: what just happened stays. */ stays?: boolean;
  } = $props();
  const { locale } = getWords(),
    w = pickCreatorsWords(locale),
    place = localeOf({ language: locale, country: "US" }),
    counts = new Intl.NumberFormat(place);
  const PLACES = ["twitch", "kick"] as const;
  // A day is a day already, so no time zone may move it.
  const days = new Intl.DateTimeFormat(place, { dateStyle: "long", timeZone: "UTC" });
  let left = $derived(studio.left),
    linked = $derived(streams?.channels),
    said = $state(untrack(() => (deleted ? w.clip.removed : ""))),
    problem = $state(""),
    busy = $state("");
  let asking = $state.raw<LeftChannel>(),
    open = $state(false),
    heading = $state<HTMLElement>();

  /** Takes one away that the page can still show, and says so. What was gone already goes without a word. */
  async function take(id: string, path: string, words: { done: string; failed: string }, forget: () => void) {
    if (busy) return;
    busy = id;
    said = problem = "";
    const answer = await takeBack(path);
    busy = "";
    if (answer === "failed") {
      problem = words.failed;
      return;
    }
    if (answer === "done") said = words.done;
    forget();
    open = false;
    await giveLostFocus(() => heading);
  }
  const drop = (id: string) =>
    take(id, "/api/creators/posts/" + id, { done: w.clip.removed, failed: w.clip.notRemoved }, () => {
      left = { ...left, clips: left.clips.filter(clip => clip.id !== id) };
    });
  const unlink = ({ place }: LeftChannel) =>
    take(
      place,
      "/api/creators/streams/" + place,
      { done: w.channel.unlinked(w.places[place]), failed: w.channel.unlink.failed(w.places[place]) },
      () => {
        left = { ...left, channels: left.channels.filter(channel => channel.place !== place) };
        if (linked) linked = { ...linked, [place]: null };
      },
    );
  function ask(channel: LeftChannel) {
    problem = "";
    asking = channel;
    open = true;
  }
</script>

<RoomTop href="/studio" label={w.home.studioName} say={w.home.studio} />
<section
  class="studio rk-solid"
  data-creator="home"
  data-state={!studio.clips ? "left" : studio.clips.length ? "ready" : "empty"}
>
  <h1 bind:this={heading} tabindex="-1">{w.home.title}</h1>
  {#if studio.earnings}
    <a class="panel split" href={resolve("/studio/creator/earned")}>
      <strong>{pickMoneyWords(locale).earned.title}</strong><Icon name="next" />
    </a>
  {/if}
  {#if problem && !open}<p class="issue" role="alert">{problem}</p>{/if}
  {#if studio.clips}
    {#if studio.tooYoung}
      {#if studio.clips.length}<p class="hint">{w.post.young}</p>{/if}
    {:else}
      <a class="post" href={resolve("/studio/creator/post")}><Icon name="camera" />{w.home.post}</a>
    {/if}
    <div class="group list">
      <h2>{w.home.clips}</h2>
      {#if studio.clips.length}
        <ul>
          {#each studio.clips as clip (clip.id)}
            {@const line = lineOf(clip, w, n => counts.format(n))}
            <li>
              <a
                class="clip"
                href={resolve("/studio/creator/clip/[post=id]", { post: clip.id })}
                data-post={clip.state}
              >
                <span class="picture">
                  {#if clip.poster}<img src={clip.poster} alt="" loading="lazy" />{:else}<Icon name="camera" />{/if}
                </span>
                <span class="says">
                  <b>{clip.game.name}</b>
                  <StatePill kind={PILL[clip.state]} word={w.state[clip.state]} />
                  {#if line}<small>{line}</small>{/if}
                </span>
                <Icon name="next" size="small" />
              </a>
            </li>
          {/each}
        </ul>
      {:else}
        <div class="panel">
          <EmptyState icon="camera" title={w.home.none} line={studio.tooYoung ? w.post.young : w.home.noneLine} />
        </div>
      {/if}
    </div>
  {/if}
  {#if streams && linked}
    {@const { channel: c } = w}
    <div
      class="panel sheet"
      data-streams={!streams.adult
        ? "young"
        : streams.stopped
          ? "stopped"
          : linked.twitch || linked.kick
            ? "linked"
            : "none"}
    >
      <h2>{w.home.streams}</h2>
      <p class="hint">{streams.adult ? w.home.streamsLine : c.young}</p>
      {#if streams.stopped && (linked.twitch || linked.kick)}<p>{c.off}</p>{/if}
      {#each PLACES as at (at)}
        {@const one = linked[at]}
        {#if one || streams.adult}
          <div class="row stream" data-place={at}>
            <span class="place">{w.places[at]}</span>
            <span class="group">
              {#if one}<b><bdi>{one.name}</bdi></b><span class="hint">
                  {one.gone ? c.gone(w.places[at]) : streams.stopped ? c.is.stopped : c.is.linked}
                </span>
              {:else}<b>{c.is.none}</b>{/if}
            </span>
            <span class="does" class:both={one?.gone && streams.adult}>
              {#if streams.adult && (!one || one.gone)}<a
                  class="act"
                  href={resolve("/studio/creator/streams")}
                  aria-label={c.link(w.places[at])}
                >
                  {w.home.link}
                </a>{/if}
              {#if one}<Button
                  variant="quiet"
                  aria-label={c.unlink.ask(w.places[at])}
                  onclick={() => ask({ place: at, name: one.name })}
                >
                  {c.unlink.go}
                </Button>{/if}
            </span>
          </div>
        {/if}
      {/each}
    </div>
  {/if}
  {#if left.clips.length}
    <div class="group list" data-left="clips">
      <h2>{w.home.clips}</h2>
      <ul>
        {#each left.clips as clip (clip.id)}
          <li class="panel line">
            <span class="group">
              <b id="of-{clip.id}">{clip.game}</b><span class="hint">{days.format(new Date(clip.day))}</span>
            </span>
            <Button
              variant="remove"
              id="drop-{clip.id}"
              aria-labelledby="drop-{clip.id} of-{clip.id}"
              state={busy === clip.id ? "busy" : "rest"}
              busyWord={w.clip.remove}
              onclick={() => drop(clip.id)}
            >
              {w.clip.remove}
            </Button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
  {#if left.channels.length}
    <div class="group list" data-left="channels">
      <h2>{w.home.streams}</h2>
      <ul>
        {#each left.channels as channel (channel.place)}
          <li class="panel line">
            <span class="group">
              <b id="of-{channel.place}">{w.places[channel.place]}</b><span class="hint">{channel.name}</span>
            </span>
            <Button
              variant="remove"
              id="drop-{channel.place}"
              aria-labelledby="drop-{channel.place} of-{channel.place}"
              onclick={() => ask(channel)}
            >
              {w.channel.unlink.go}
            </Button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}
</section>

{#if asking}
  {@const { unlink: u } = w.channel}
  <!-- While the gate is shut nobody can link one, so then it doesn't say that they can do it again. -->
  <ConfirmCard
    bind:open
    question={u.ask(w.places[asking.place])}
    line={streams ? together(u.line, u.keeps) : u.keeps}
    yes={u.go}
    keep={u.stay}
    danger
    error={problem || undefined}
    state={busy ? "busy" : "rest"}
    busyWord={u.go}
    onclose={() => {
      problem = "";
    }}
    onyes={() => asking && unlink(asking)}
  />
{/if}
{#if said}{#key said}<Toast
      message={said}
      {stays}
      ongone={() => {
        said = "";
      }}
    />{/key}{/if}

<style>
  .studio a.post {
    background: var(--pay);
    color: var(--chalk);
    justify-content: center;
    gap: var(--space-2);
    border-radius: var(--radius-field);
    min-height: var(--target);
    text-decoration: none;
  }
  ul {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .list {
    gap: var(--space-3);
  }
  a.clip {
    display: grid;
    grid-template-columns: 5.75rem minmax(0, 1fr) auto;
    gap: var(--space-4);
    padding: var(--space-3);
    border-radius: var(--radius-small);
    background: var(--felt-raised);
    color: var(--chalk);
    text-decoration: none;
  }
  a.clip:hover {
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  .picture {
    display: grid;
    place-items: center;
    overflow: hidden;
    aspect-ratio: 3 / 4;
    border-radius: var(--radius-box);
    background: var(--felt);
    color: var(--sage);
  }
  .picture img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .says {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    min-width: 0;
  }
  .says b {
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
  }
  .says small {
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2) var(--space-4);
  }
  .line .group {
    flex: 1 1 10rem;
  }
  .stream {
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-3);
  }
  .place {
    min-width: calc(var(--menu-item) + var(--space-3));
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-chip);
    background: var(--felt);
    font-size: var(--text-sm);
    font-weight: var(--weight-strong);
    text-align: center;
  }
  .stream .group {
    gap: 0;
  }
  .does {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
    gap: var(--space-2);
  }
  .does :global(.button) {
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt);
    font-size: var(--text-md);
    line-height: var(--line-tight);
  }
  /* Two buttons would leave no room for the name. */
  @media (max-width: 37.5rem) {
    .does.both,
    .does:not(:lang(en)) {
      grid-column: 1 / -1;
    }
  }
  @media (max-width: 37.5rem) {
    a.clip {
      grid-template-columns: 4.5rem minmax(0, 1fr) auto;
      gap: var(--space-3);
    }
  }
</style>
