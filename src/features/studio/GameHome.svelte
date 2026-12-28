<!-- Xbox Game Pass, studio.html#live and #offhome -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import StatePill from "../../lib/ui/StatePill.svelte";
  import { getWords } from "../../lib/ui/words.ts";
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
  import { release, type Asked, type Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";

  let { game, asked = null, waiting, reason, byAi = false, look, confirm, store = { selling: 0, waiting: 0, closed: null }, awards, languages, pulse, fans, fanQuestion, testing = true, trying = false, version, editions = [] }: {
    /** What the version players have is called. */
    version?: string | null;
    /** The versions players pick beside the one for everyone. */
    editions?: MyEdition[];
    fans?: FanSetting;
    /** What an Owner is asked about it, for a studio's team. */
    asked?: Asked;
    /** Whether it can be playtested. Not once it is out. */
    testing?: boolean;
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
    game: Game; waiting?: string | null; reason?: string | null; /** A machine sent it back last, so no person has looked yet. */ byAi?: boolean; /** Where the ask to look again stands. */ look?: AppealState | null; confirm?: "take-off" | "throw-away";
  } = $props();
  let off = $state(untrack(() => confirm === "take-off"));
  let discard = $state(untrack(() => confirm === "throw-away"));
  let put = $state(false);
  const { locale } = getWords();
  const { rooms: r, studio: w, social } = pickMakerWords(locale);
  const { store: selling, achievements, kit } = pickSellingWords(locale);
  const { list: versions } = pickVersionWords(locale);
  const t = pickTryWords(locale), spoken = pickLanguagesWords(locale), picks = pickEditionWords(locale);
  const base = $derived("/make/" + game.slug);
  const view = $derived(game.state === "taken_down" ? "down" : game.state === "taken_off" ? "off"
    : game.state === "waiting" ? "waiting" : game.soon ? "soon" : "live");
  const sells = $derived(["bag", selling.title, !store ? selling.failed : store.closed ? selling[store.closed] : selling.tile(store.selling, store.waiting), base + "/store"] as const);
  const earns = $derived(awards === undefined ? [] : [["star", achievements.title, !awards ? achievements.failed : view === "off" ? achievements.gameOff
    : achievements.tile(awards.live, awards.waiting), base + "/achievements"]] as const);
  const speaks = $derived(languages === undefined ? [] : [["globe", spoken.title, !languages ? spoken.failed : spoken.tile(languages.on, languages.all), base + "/languages"]] as const);
  const uses = $derived(["code", kit.title, awards === undefined ? kit.tileClosed : kit.tile, base + "/kit"] as const);
  /** Its store, its files and taking it off are an Owner's. */
  const edits = $derived(!!asked?.edits);
  const tries = $derived(trying && !edits ? [["play", t.title, t.hint, base + "/try"] as const] : []);
  /** While a new game waits, and while it is off, only its try link, its store, its achievements, its languages and the kit have something to open. */
  const rooms = $derived(view === "waiting" || view === "off" ? [...tries, ...edits ? [] : [sells], ...earns, ...speaks, uses] : [
    ...tries,
    ["edit", r.page, r.pageHint, base + "/page"],
    ["image", r.yours, r.look, "/g/" + game.slug + "?edit=1"],
    ...game.state === "live" && !edits ? [["restart", versions.title, version ? versions.tile(version) : versions.tileNone, base + "/versions"]] as const : [],
    ["bars", r.numbers, r.visits, base + "/numbers"],
    ...game.state === "live" ? [
      ["star", social.reviews, social.reviewsHint, base + "/reviews"],
      ["chat", social.talks, social.talksHint, base + "/talks"],
    ] as const : [],
    ...edits ? [] : [sells],
    ...earns,
    ...speaks,
    uses,
    ...testing && !edits ? [["pad", r.testers, r.invite, base + "/playtesters"]] as const : [],
  ] as const);
</script>

<RoomTop href="/make" label={w.games} inert={off || discard || put} />
<section id="live" class="studio rooms rk-solid" data-state={view}>
  <div class="stack" inert={off || discard || put}>
    <div class="panel split">
      {#if game.poster}<img class="cover" src={game.poster} alt="" />{/if}
      <div class="group">
        <div><StatePill kind={view === "live" ? "live" : view === "waiting" || view === "soon" ? "waiting" : "retired"}
          word={view === "down" ? w.state.refused : view === "off" ? w.state.off : view === "waiting" ? w.waiting
            : game.soon ? w.soon(release(game.soon, locale)) : w.state.live} /></div>
        <h1>{game.name}</h1>
        {#if game.state === "live"}<p class="hint">{game.soon ? r.wishlist : r.find}</p>{/if}
        {#if editions.length}
          <ul class="picks" aria-label={picks.card.title} data-picks>
            <li><b>{picks.card.everyone}</b><StatePill kind="live" word={picks.page.live} /></li>
            {#each editions as one (one.code)}<li><b>{one.name}</b><StatePill kind={EDITION_LOOKS[one.state]} word={{ draft: picks.page.draft, waiting: picks.page.waiting, sent_back: picks.page.sentBack, live: picks.page.live }[one.state]} /></li>{/each}
          </ul>
        {/if}
      </div>
      {#if game.state === "live"}<a href={resolve("/g/[slug]", { slug: game.slug })}>{r.see}<Icon name="next" /></a>{/if}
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
        <a href={resolve(base + "/check")}>{r.edit}</a>
      {:else if view !== "off"}
        <HeldChanges {game} {asked} />
      {/if}
      <nav class="tiles">
        {#each rooms as [icon, title, hint, path] (path)}
          <a class="panel tile" data-sveltekit-preload-data={path.endsWith("/try") ? "off" : undefined} href={resolve(path)}>
            <Icon name={icon} /><span class="group"><b>{title}</b><span class="hint">{hint}</span></span><Icon name="next" />
          </a>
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
    {#if asked?.waits}<OwnerSaid {asked} /><a href={resolve(base + "/ok")}>{pickChangesWords(locale).look}</a>{:else}<GameAction {game} action="put-back" bind:open={put} inactive={discard} />{/if}
    <GameAction {game} action="throw-away" bind:open={discard} inactive={put} />
  {:else if view === "waiting" && !game.everLive}
    <GameAction {game} action="throw-away" bind:open={discard} />
  {/if}
</section>

<style>
  .picks { display: flex; flex-wrap: wrap; gap: var(--space-2) var(--space-4); margin: 0; padding: 0; list-style: none; }
  .picks li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); min-width: 0; }
</style>
