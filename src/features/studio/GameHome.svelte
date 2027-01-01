<!-- Xbox Game Pass, studio.html#live and #offhome -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import type { AppealState } from "../actions/actions.browser.ts";
  import AskAgain from "./AskAgain.svelte";
  import GameAction from "./GameAction.svelte";
  import HeldChanges from "./HeldChanges.svelte";
  import OwnerSaid from "./OwnerSaid.svelte";
  import InFeed, { type Pulse } from "./InFeed.svelte";
  import type { FanSetting } from "../creators/creators.browser.ts";
  import type { Closed } from "./extras.ts";
  import { pickVersionWords } from "../../lib/words/versions/index.ts";
  import { pickEditionWords } from "../../lib/words/editions/index.ts";
  import { EDITION_LOOKS, type MyEdition } from "./versions/edition.ts";
  import RoomTile from "./RoomTile.svelte";
  import { release, type Asked, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let {
    game,
    asked = null,
    waiting,
    reason,
    byAi = false,
    look,
    confirm,
    store = { selling: 0, waiting: 0, closed: null },
    awards,
    languages,
    pulse,
    fans,
    fanQuestion,
    testing = true,
    askers = 0,
    trying = false,
    version,
    editions = [],
    played,
    reviews,
    talks,
  }: {
    /** How many people played in the last 7 days. Null when that is under 10, and nothing when it wasn't counted. */ played?:
      number | null;
    /** `fresh` came in the last 7 days and waits for their answer. Null when they didn't load. */
    reviews?: { mean: number | null; count: number; fresh: number } | null;
    talks?: { count: number; fresh: number } | null;
    /** What the version players have is called. */
    version?: string | null;
    /** The versions players pick beside the one for everyone. */
    editions?: MyEdition[];
    fans?: FanSetting;
    /** What an Owner is asked about it, for a studio's team. */
    asked?: Asked;
    /** Whether it can be playtested. Not once it is out. */
    testing?: boolean;
    /** How many asked to playtest it and wait for an answer. Null when they didn't load. */
    askers?: number | null;
    /** Whether it has files that players can't play yet. */
    trying?: boolean;
    fanQuestion?: boolean;
    /** How many extras players can buy, how many wait for a check, and why no player sees them. Null when they didn't load. */
    store?: { selling: number; waiting: number; closed: Closed } | null;
    /** How many achievements players can earn, and how many wait for a check. Null when they didn't load, and nothing while no game may have one. */
    awards?: { live: number; waiting: number } | null;
    /** How many languages its page is in, of all its maker added. Null when they didn't load. */
    languages?: { on: number; all: number } | null;
    /** What the feed shows of how many are playing now. Nothing while the owner hasn't opened that, and when it didn't load. */
    pulse?: Pulse;
    game: Game;
    waiting?: string | null;
    reason?: string | null;
    /** A machine sent it back last, so no person has looked yet. */ byAi?: boolean;
    /** Where the ask to look again stands. */ look?: AppealState | null;
    confirm?: "take-off" | "throw-away";
  } = $props();
  let off = $state(untrack(() => confirm === "take-off"));
  let discard = $state(untrack(() => confirm === "throw-away"));
  let put = $state(false);
  const { locale } = getWords();
  const { rooms: r, studio: w, social } = pickMakerWords(locale);
  const { store: selling, achievements, kit } = pickSellingWords(locale);
  const { list: versions } = pickVersionWords(locale);
  const t = pickTryWords(locale),
    spoken = pickLanguagesWords(locale),
    picks = pickEditionWords(locale);
  const whole = new Intl.NumberFormat(locale),
    score = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const base = $derived("/make/" + game.slug);
  const visits = $derived(
    played === undefined ? r.visits : played === null ? r.playedFew : r.played(whole.format(played), played),
  );
  const view = $derived(
    game.state === "taken_down"
      ? "down"
      : game.state === "taken_off"
        ? "off"
        : game.state === "waiting"
          ? "waiting"
          : game.soon
            ? "soon"
            : "live",
  );
  const shop = !hides("store");
  const sells = $derived([
    "bag",
    selling.title,
    !store ? selling.failed : store.closed ? selling[store.closed] : selling.tile(store.selling, store.waiting),
    base + "/store",
  ] as const);
  const earns = $derived(
    awards === undefined || !shop
      ? []
      : ([
          [
            "star",
            achievements.title,
            !awards
              ? achievements.failed
              : view === "off"
                ? achievements.gameOff
                : achievements.tile(awards.live, awards.waiting),
            base + "/achievements",
          ],
        ] as const),
  );
  const speaks = $derived(
    languages === undefined
      ? []
      : ([
          [
            "globe",
            spoken.title,
            !languages ? spoken.failed : spoken.tile(languages.on, languages.all),
            base + "/languages",
          ],
        ] as const),
  );
  const uses = $derived([
    "code",
    kit.title,
    hides("store") ? kit.pauses : awards === undefined ? kit.tileClosed : kit.tile,
    base + "/kit",
  ] as const);
  /** Its store, its files and taking it off are an Owner's. */
  const edits = $derived(!!asked?.edits);
  /** Only an Owner answers a review, so nobody else is told how many wait. */
  const unanswered = $derived(edits ? 0 : (reviews?.fresh ?? 0));
  const tries = $derived(trying && !edits ? [["play", t.title, t.hint, base + "/try"] as const] : []);
  /** While a new game waits, and while it is off, only its try link, its store, its achievements, its languages and the kit have something to open. */
  const rooms = $derived(
    view === "waiting" || view === "off"
      ? [...tries, ...(edits || !shop ? [] : [sells]), ...earns, ...speaks, uses]
      : ([
          ...tries,
          ["edit", r.page, r.pageHint, base + "/page"],
          ["taste", r.yours, r.look, "/g/" + game.slug + "?edit=1"],
          ...(game.state === "live" && !edits
            ? ([
                ["restart", versions.title, version ? versions.tile(version) : versions.tileNone, base + "/versions"],
              ] as const)
            : []),
          ["bars", r.numbers, visits, base + "/numbers"],
          ...(game.state === "live" && !hides("reviews")
            ? ([
                [
                  "reply",
                  social.reviews,
                  reviews?.count
                    ? social.reviewsTile(
                        reviews.mean === null ? null : score.format(reviews.mean),
                        reviews.count,
                        unanswered,
                      )
                    : social.reviewsHint,
                  base + "/reviews",
                  unanswered,
                ],
              ] as const)
            : []),
          ...(game.state === "live" && !hides("talks")
            ? ([
                [
                  "share",
                  social.talks,
                  talks?.count ? social.talksTile(talks.count, talks.fresh) : social.talksHint,
                  base + "/talks",
                  talks?.fresh,
                ],
              ] as const)
            : []),
          ...(edits || !shop ? [] : [sells]),
          ...earns,
          ...speaks,
          uses,
          ...(testing && !edits && !hides("early")
            ? ([
                [
                  "pad",
                  r.testers,
                  askers ? r.askers(whole.format(askers), askers) : r.invite,
                  base + "/playtesters",
                  askers ?? 0,
                ],
              ] as const)
            : []),
        ] as const),
  );
</script>

<RoomTop href="/make" label={w.games} clear={!!game.poster} inert={off || discard || put} />
<section id="live" class="studio rooms rk-solid" data-state={view}>
  {#if game.poster}<div class="behind" aria-hidden="true"><img src={game.poster} alt="" /></div>{/if}
  <div class="stack" inert={off || discard || put}>
    <div class="head">
      {#if game.poster}<img class="cover" src={game.poster} alt="" />{/if}
      <div class="says">
        <div>
          <StatePill
            kind={view === "live" ? "live" : view === "waiting" || view === "soon" ? "waiting" : "retired"}
            word={view === "down"
              ? w.state.refused
              : view === "off"
                ? w.state.off
                : view === "waiting"
                  ? w.waiting
                  : game.soon
                    ? w.soon(release(game.soon, locale))
                    : w.state.live}
          />
        </div>
        <h1>{game.name}</h1>
        {#if game.state === "live"}
          <p class="hint">{game.soon && !hides("early") ? r.wishlist : r.find}</p>
          <a class="act main big" href={resolve("/g/[slug]", { slug: game.slug })}><Icon name="play" />{r.see}</a>
        {/if}
        {#if editions.length}
          <ul class="picks" aria-label={picks.card.title} data-picks>
            <li><b>{picks.card.everyone}</b><StatePill kind="live" word={picks.page.live} /></li>
            {#each editions as one (one.code)}<li>
                <b>{one.name}</b><StatePill
                  kind={EDITION_LOOKS[one.state]}
                  word={{
                    draft: picks.page.draft,
                    waiting: picks.page.waiting,
                    sent_back: picks.page.sentBack,
                    live: picks.page.live,
                  }[one.state]}
                />
              </li>{/each}
          </ul>
        {/if}
      </div>
    </div>
    {#if view === "down"}
      <p>{reason}</p>
      {#if look && !edits}<AskAgain slug={game.slug} {look} />{/if}
    {:else}
      {#if waiting && view !== "off"}
        <div class="group" role="status">
          {#if game.state === "live"}<h2>{w.state.held}</h2>{/if}
          <p>{waiting}</p>
        </div>
        {#if look === "asked"}<AskAgain slug={game.slug} {look} {byAi} />{/if}
      {/if}
      {#if edits && view === "off"}<p class="hint">{pickChangesWords(locale).wrong.off}</p>{/if}
      {#if view === "waiting"}
        <a class="act" href={resolve(base + "/check")}>{r.edit}</a>
      {:else if view !== "off"}
        <HeldChanges {game} {asked} />
      {/if}
      <nav class="tiles">
        {#each rooms as [icon, title, hint, path, fresh] (path)}
          <RoomTile {icon} {title} line={hint} href={path} {fresh} />
        {/each}
      </nav>
      {#if pulse !== undefined || fans}
        <InFeed slug={game.slug} name={game.name} away={view === "off"} {pulse} {fans} {fanQuestion} />
      {/if}
    {/if}
  </div>
  {#if edits}<!-- An Owner's. -->
  {:else if game.state === "live"}
    <GameAction {game} action="take-off" bind:open={off} />
  {:else if view === "off"}
    {#if asked?.waits}<OwnerSaid {asked} /><a class="act main" href={resolve(base + "/ok")}>
        {pickChangesWords(locale).look}
      </a>{:else}<GameAction {game} action="put-back" bind:open={put} inactive={discard} />{/if}
    <GameAction {game} action="throw-away" bind:open={discard} inactive={put} />
  {:else if view === "waiting" && !game.everLive}
    <GameAction {game} action="throw-away" bind:open={discard} />
  {/if}
</section>

<style>
  .picks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .picks li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  /* The game's own picture, out of focus behind the whole page. The felt over it keeps every word readable on any picture. */
  .behind {
    position: fixed;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .behind img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: var(--clip-dim);
    transform: scale(var(--clip-blur-scale));
  }
  .behind::after {
    content: "";
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--felt) 72%, transparent);
  }
  /* Over the picture. A question's card places itself. */
  section > :global(:not(.behind, dialog)) {
    position: relative;
  }
  .head {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--space-5);
  }
  .head:not(:has(> .cover)) {
    grid-template-columns: minmax(0, 1fr);
  }
  .says {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
    min-width: 0;
  }
  .studio .head .cover {
    max-height: 34vh;
    border-radius: var(--radius-small);
    box-shadow: var(--card-shadow);
  }
  .says .act {
    padding-inline: var(--space-6);
  }
  .studio .tiles {
    gap: var(--space-3);
  }
  @media (orientation: portrait) {
    .head {
      grid-template-columns: minmax(0, 1fr);
    }
    .studio .head .cover {
      max-height: none;
    }
    .says .act {
      width: 100%;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .studio .head .cover {
      justify-self: start;
      width: auto;
      max-width: 100%;
      height: 30vh;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .head {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .studio .head .cover {
      width: auto;
      height: 34vh;
    }
  }
</style>
