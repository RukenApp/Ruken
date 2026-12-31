<!-- Xbox Game Pass, studio.html#s-okchange -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { giveFocus, giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import type { AppealState } from "../actions/actions.browser.ts";
  import type { MediaToOk } from "../games/games.browser.ts";
  import { post } from "./answers.ts";
  import AskAgain from "./AskAgain.svelte";
  import MineBox from "./MineBox.svelte";
  import type { Asked, Game, Summary } from "./rooms.ts";
  import { changesIn, changeTitle, putIn } from "./said.ts";
  import { page } from "$app/state";
  import SendBack from "./SendBack.svelte";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    visit = (path: string) => location.assign(path),
    refresh = invalidateAll,
    game,
    asked,
    seen,
    before,
    after,
    media,
    newFiles = false,
    agreed = true,
    unfixed = false,
    look = null,
    byAi = false,
    sample = {},
  }: {
    visit?: (path: string) => void;
    refresh?: () => Promise<void>;
    game: Game;
    asked: NonNullable<Asked>;
    /** When the game last changed as this page shows it, so a yes is to this very version. */ seen: string | null;
    before: Summary;
    after: Summary;
    media: MediaToOk;
    /** Its files are new too. */ newFiles?: boolean;
    /** An Owner said yes to the maker agreement. */ agreed?: boolean;
    /** Something Ruken sent back in it isn't fixed. */ unfixed?: boolean;
    /** Where the ask to look again stands. */ look?: AppealState | null;
    byAi?: boolean;
    /** For the catalogue. */ sample?: { problem?: string; back?: string; sent?: boolean };
  } = $props();
  const words = getWords(),
    maker = pickMakerWords(words.locale),
    w = pickChangesWords(words.locale),
    p = w.page;
  const live = $derived(game.state === "live"),
    asks = $derived(!!asked.ask && !asked.ask.back),
    by = $derived(asks ? asked.ask!.by : null),
    whose = $derived((part: keyof typeof asked.who) => p.change(asked.who[part] ?? (live ? null : by)));
  const rows = $derived(changesIn({ live, parts: game.parts, before, after }, words, maker));
  let busy = $state(false),
    problem = $state(untrack(() => sample.problem ?? "")),
    saying = $state(untrack(() => sample.back !== undefined)),
    sent = $state(untrack(() => !!sample.sent));
  let playing = $state<number>(),
    heading = $state<HTMLElement>(),
    sheet = $state<HTMLElement>();
  let mine = $state(false),
    missed = $state(false);
  async function yes() {
    missed = !!game.asksMine && !mine;
    if (busy || missed) return;
    busy = true;
    problem = "";
    try {
      await post(`/api/make/${game.slug}/ok`, { say: "yes", seen, ...(game.asksMine && { mine }) }, p.failed);
      visit("/make?sent");
    } catch (e) {
      // What it changed to is on the page before they read that it did.
      await refresh();
      problem = e instanceof Error ? e.message : p.failed;
      busy = false;
      await giveLostFocus(() => heading);
    }
  }
  async function back() {
    sent = true;
    await giveLostFocus(() => heading);
  }
  async function play(n: number) {
    playing = n;
    await tick();
    // The button that was pressed is gone. The sound is the first thing there is to press now.
    giveFocus(sheet?.querySelector<HTMLElement>("[data-clip] button"));
  }
</script>

{#snippet part(label: string, note: string)}<span class="hint">{label} · {note}</span>{/snippet}
{#snippet looks({ colours, font }: { colours: string[]; font: keyof typeof maker.look.fonts })}
  <span class="look">
    <span class="swatch">
      {#each colours as colour, i (i)}<i style:background={colour}></i>{/each}
    </span>{maker.look.fonts[font]}
  </span>
{/snippet}

<RoomTop href="/make" label={p.back} />
<section
  class="studio rooms rk-solid"
  data-ok-change
  data-state={sent ? "back" : busy ? "sending" : problem ? "failed" : "ready"}
>
  <div class="two">
    <div class="group top">
      <h1 bind:this={heading} tabindex="-1">{changeTitle(asked.ask, live, game.name, w)}</h1>
      <p>{sent ? w.sendBack.done(page.data.quiet ? null : by) : p.lede}</p>
    </div>
    {#if !sent}
      <div class="group buttons">
        {#if problem}<FieldError text={problem} />{/if}
        {#if unfixed}<p>{maker.questions.fix}</p>
          <a class="act" href={resolve("/make/" + game.slug)}>{maker.rooms.home}</a>
        {:else if agreed}{#if game.asksMine}<MineBox bind:mine {missed} />{/if}
          <Button wide state={busy ? "busy" : "rest"} busyWord={p.busy} onclick={yes}>{p.yes}</Button>
        {:else}<a class="act main" href={resolve("/make/" + game.slug + "/agreement")}>{p.deal}</a>{/if}
        {#if asks}<Button wide variant="quiet" state={busy ? "disabled" : "rest"} onclick={() => (saying = true)}>
            {p.no(by)}
          </Button>{/if}
        {#if look === "open"}<AskAgain slug={game.slug} {look} {byAi} {seen} />{/if}
      </div>
    {/if}
    <div class="panel changes" bind:this={sheet}>
      {#each rows as { part: which, label, before: was, after: now } (which)}
        {@const change = was === null ? null : putIn(was, now)}
        {#if was !== null}
          <div class="change" data-part={which} data-was>
            {@render part(label, change?.taken ? p.before : p.nothing)}<b class="was">{was || p.empty}</b>
          </div>
        {/if}
        <div class="change" data-part={which}>
          {#if was === null}<span class="hint">{label}</span>{:else}{@render part(label, whose(which))}{/if}
          <b>
            {#if change && was}{change.head}{#if change.added}<mark>
                  {change.added}
                </mark>{/if}{change.tail}{:else}{now || p.empty}{/if}
          </b>
        </div>
      {/each}
      {#if media.look}
        <div class="change" data-part="page_look" data-was>
          {@render part(p.colours, p.before)}{@render looks(media.look.now)}
        </div>
        <div class="change" data-part="page_look">
          {@render part(p.colours, whose("page_look"))}{@render looks(media.look.next)}
        </div>
      {/if}
      {#if media.banner}
        {#if media.banner.now}<div class="change" data-part="banner" data-was>
            {@render part(p.banner, p.before)}<img class="wide" src={media.banner.now} alt={p.banner} />
          </div>{/if}
        <div class="change" data-part="banner">
          {@render part(p.banner, whose("page_look"))}<img class="wide" src={media.banner.next} alt={p.banner} />
        </div>
      {/if}
      {#if media.clips.length}
        <div class="change" data-part="clips">
          {#if live}{@render part(
              p.allClips,
              whose(media.clips[0]!.shape === "wide" ? "wide_video" : "upright_video"),
            )}<b>{p.clips(media.clips.length)}</b>{:else}<span class="hint">{p.allClips}</span>{/if}
          <div class="shots">
            {#each media.clips as { shape, poster, video, was }, n (n)}
              {#if was}<div class="shot old" class:upright={shape === "upright"} data-was>
                  {#if was.poster}<img src={was.poster} alt="" />{/if}<span class="tag">{p.before}</span>
                </div>{/if}
              <div class="shot" class:upright={shape === "upright"} data-clip>
                {#if !video}<p class="hint">{p.getting}</p>
                {:else if playing === n}
                  <ClipPlayer
                    contained
                    controls
                    solidSound
                    fixedWide={shape === "wide"}
                    tall={shape === "wide" ? undefined : video}
                    wide={shape === "wide" ? video : undefined}
                    poster={poster ?? undefined}
                    label={p.allClips}
                  />
                {:else}<img src={poster ?? ""} alt="" /><span class="press">
                    <IconButton icon="play" label={maker.rooms.play} onclick={() => play(n)} />
                  </span>{/if}
              </div>
            {/each}
          </div>
        </div>
      {/if}
      {#if media.pictures.length}
        <div class="change" data-part="pictures">
          {#if live}{@render part(p.allPictures, whose("pictures"))}<b>
              {p.pictures(media.pictures.length)}
            </b>{:else}<span class="hint">{p.allPictures}</span>{/if}
          <div class="shots">
            {#each media.pictures as { src, alt, was }, n (n)}
              {#if was}<div class="shot old" data-was>
                  <img src={was.src} alt={was.alt} /><span class="tag">{p.before}</span>
                </div>{/if}
              <img class="wide" {src} {alt} />
            {/each}
          </div>
        </div>
      {/if}
      {#each media.posts as { id, title, body, picture, was, tells } (id)}
        {#if was}<div class="change" data-part="updates" data-was>
            {@render part(p.post(was.title), p.before)}<span class="was">{was.body}</span>{#if was.picture}<img
                class="wide"
                src={was.picture}
                alt=""
              />{/if}
          </div>{/if}
        <div class="change" data-part="updates">
          {@render part(p.post(title), whose("updates"))}<b>{body}</b>{#if picture}<img
              class="wide"
              src={picture}
              alt=""
            />{:else if was?.picture}<span data-gone>{p.noPicture}</span>{/if}{#if tells}<span data-tells>
              {p.tells}
            </span>{/if}
        </div>
      {/each}
      {#if newFiles}<div class="change" data-part="files"><b>{p.files}</b></div>{/if}
    </div>
  </div>
</section>
<SendBack bind:open={saying} slug={game.slug} {by} sample={sample.back} onback={back} />
{#if sent}<Toast message={w.sendBack.done(page.data.quiet ? null : by)} stays={!!sample.sent} />{/if}

<style>
  .two {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  .two > .changes {
    order: 1;
  }
  .two > .buttons {
    order: 2;
  }
  .buttons > a {
    justify-content: center;
  }
  .changes {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
  }
  .change {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    padding-block: var(--space-4);
    overflow-wrap: anywhere;
  }
  .change:first-child {
    padding-top: 0;
  }
  .change:last-child {
    padding-bottom: 0;
  }
  .change + .change {
    border-top: var(--thin-line) solid var(--wash);
  }
  .was {
    color: var(--sage);
    font-weight: var(--weight-text);
  }
  mark {
    border-radius: var(--radius-chip);
    background: var(--pay);
    color: var(--chalk);
    box-decoration-break: clone;
    -webkit-box-decoration-break: clone;
  }
  .look {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    font-weight: var(--weight-strong);
  }
  .swatch {
    display: flex;
    overflow: hidden;
    border-radius: var(--radius-box);
  }
  .swatch i {
    width: var(--target-small);
    height: var(--target-small);
  }
  .shots {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
  .wide,
  .shot {
    width: min(17.5rem, 100%);
    aspect-ratio: 16/9;
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  .shot {
    position: relative;
    display: grid;
    place-items: center;
    overflow: hidden;
    background: var(--felt);
  }
  .shot.upright {
    width: min(10rem, 100%);
    aspect-ratio: 9/16;
  }
  .shot > img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .shot > p {
    padding: var(--space-3);
    text-align: center;
  }
  .tag {
    position: absolute;
    inset: auto auto var(--space-2) var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt);
  }
  .press {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
  /* On a phone the two buttons stay at the foot of the screen, as drawn. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .two > .buttons {
      position: sticky;
      bottom: 0;
      z-index: 1;
      padding-block: var(--space-3);
      background: var(--felt);
    }
    .wide,
    .old:not(.upright) {
      width: 100%;
    }
  }
  @media (min-width: 37.5625rem) and (orientation: portrait) {
    .two {
      width: min(42.5rem, 100%);
      margin-inline: auto;
    }
  }
  @media (min-width: 48rem) and (orientation: landscape) {
    .two {
      grid-template: "top changes" auto "buttons changes" 1fr / minmax(0, 2fr) minmax(0, 3fr);
      gap: var(--space-5) var(--space-6);
    }
    .two > .top {
      grid-area: top;
    }
    .two > .buttons {
      grid-area: buttons;
      align-self: start;
    }
    .two > .changes {
      grid-area: changes;
      align-self: start;
    }
  }
</style>
