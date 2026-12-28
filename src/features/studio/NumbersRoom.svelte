<!-- Xbox Game Pass, studio.html#r-numbers. What a game reports is in the cards of the rest: no mockup draws its stats and events. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Switch from "../../lib/ui/Switch.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { post } from "./answers.ts";
  import { cash } from "./extras.ts";
  import type { Game } from "./rooms.ts";
  import "./studio.css";

  const periods = ["7d", "28d", "12m", "all"] as const;
  const { locale, list } = getWords();
  const { numbers: w, rooms: r, studio } = pickMakerWords(locale);
  const { numbers: said, achievements, kit } = pickSellingWords(locale);
  const metrics = { peoplePlayed: w.played, newPlayers: w.newPlayers, cameBack: w.cameBack, timePerPlayerMs: w.time, newWishlists: w.wishlists };
  const labels = { nextDay: w.nextDay, afterWeek: w.week, afterMonth: w.month };
  type Figure = number | string;
  type Metrics = keyof typeof metrics;
  type Figures = { period: string; showsPlayerCount: boolean } & ({ state: "empty" } | ({
    state: "ready"; change: Record<Metrics, number | null>; retention: Record<keyof typeof labels, Figure>;
    daily: { day: string; people: Figure }[];
  } & Record<Metrics, Figure>));
  /** An achievement by its name, or that fewer than 10 people earned it. */
  type Award = { name: string; percent: number | null } | string | null;
  type Row = { id: string; name: string; stopped: boolean; people: Figure };
  /** What the game itself reported, null while Ruken keeps none of it, or "failed" when it couldn't be read. */
  type Reported = { most: Award; rarest: Award; stats: (Row & { lowerIsBetter: boolean; middle: number | null })[]; events: (Row & { times: number | null })[] };
  /** What its extras made this person, null while nobody can be paid and for someone with no share, or "failed" when it couldn't be read. */
  type Earned = { cents: number; change: number | null } | "failed" | null;
  let { game, figures, earned = null, reported = null, looks = false }: { /** They can't change anything here. */ looks?: boolean; game: Game; figures: Figures; earned?: Earned; reported?: Reported | "failed" | null } = $props();
  let checked = $state(untrack(() => figures.showsPlayerCount));
  let status = $state<"rest" | "saving" | "failed">("rest");
  const base = $derived("/make/" + game.slug);
  const max = $derived(figures.state === "ready" ? Math.max(1, ...figures.daily.map(d => typeof d.people === "number" ? d.people : 0)) : 1);
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  function display(value: Figure, time = false, percent = false) {
    return typeof value === "string" ? value : time ? r.minutes(Math.round(value / 60000)) : value.toLocaleString(locale) + (percent ? "%" : "");
  }
  const awardOf = (award: NonNullable<Award>) =>
    typeof award === "string" ? award : award.percent === null ? award.name : award.name + " · " + display(award.percent, false, true);
  async function toggle(show: boolean) {
    status = "saving";
    try {
      await post("/api/make/" + game.slug + "/state", { action: "count", show }, studio.failed);
      status = "rest";
    } catch {
      status = "failed";
      checked = !show;
    }
  }
</script>

{#snippet row({ name, people, stopped }: Row, facts: (string | null)[])}
  {@const line = [...facts, stopped ? kit.stopped : null].filter(fact => fact !== null).join(" · ")}
  <div class="group">
    <div class="split">{name}<b>{typeof people === "number" ? said.people(display(people)) : people}</b></div>
    {#if line}<span class="hint">{line}</span>{/if}
  </div>
{/snippet}

<section id="r-numbers" class="studio rooms rk-solid" data-state={figures.state}>
  <a href={resolve(base)}><Icon name="back" />{game.name}</a>
  <h1>{r.numbers}</h1>
  <nav class="periods">
    {#each periods as period, i (period)}
      <a href={resolve(base + "/numbers?period=" + period)} aria-current={figures.period === period ? "page" : undefined}>{w.periods[i]}</a>
    {/each}
  </nav>
  {#if figures.state === "empty"}<h2>{w.empty}</h2>
  {:else}
    <div class="metrics">
      {#each Object.keys(metrics) as key (key)}
        {@const metric = key as Metrics}
        {@const time = metric === "timePerPlayerMs"}
        {@const change = figures.change[metric]}
        <div class="panel group">
          <b>{metrics[metric]}</b><strong>{display(figures[metric], time)}</strong>
          {#if change !== null}<span class="hint" title={r.comparison}>{change > 0 ? "+" : ""}{display(change, time, !time)}</span>{/if}
        </div>
      {/each}
      {#if earned}
        <div class="panel group" data-earned>
          <b>{said.earned}</b>
          {#if earned === "failed"}<p>{list.didntLoad}</p>
          {:else}
            <strong>{cash(earned.cents, locale)}</strong>
            {#if earned.change !== null}<span class="hint" title={r.comparison}>{earned.change > 0 ? "+" : ""}{display(earned.change, false, true)}</span>{/if}
            <span class="hint">{said.fees}</span>
          {/if}
        </div>
      {/if}
    </div>
    <div class="tiles">
      <div class="panel group">
        <h2>{w.daily}</h2>
        <div class="group days">
          {#each figures.daily as { day, people } (day)}
            <div class="group"><div class="split"><time datetime={day}>{date.format(new Date(day))}</time><b>{display(people)}</b></div>
              {#if typeof people === "number"}<span class="bar" style:width={100 * people / max + "%"}></span>{/if}
            </div>
          {:else}<p>{w.empty}</p>{/each}
        </div>
      </div>
      <div class="panel group">
        <h2>{w.retention}</h2>
        {#each Object.entries(figures.retention) as [key, value] (key)}
          <div class="split">{labels[key as keyof typeof labels]}<b>{display(value, false, true)}</b></div>
        {/each}
      </div>
      {#if reported === "failed"}
        <div class="panel group" data-reported="failed"><h2>{said.events}</h2><p>{list.didntLoad}</p></div>
      {:else if reported}
        <!-- An achievement and a best are kept for good, so these two cards are of all time in every period. -->
        <div class="panel group" data-reported="achievements">
          <h2>{achievements.title}</h2><span class="hint">{w.periods[3]}</span>
          {#if reported.most}<div class="split">{said.most}<b>{awardOf(reported.most)}</b></div>{:else}<p>{said.none}</p>{/if}
          {#if reported.rarest}<div class="split">{said.rarest}<b>{awardOf(reported.rarest)}</b></div>{/if}
        </div>
        {#if reported.stats.length}
          <div class="panel group" data-reported="stats">
            <h2>{said.stats}</h2><span class="hint">{w.periods[3]}</span>
            {#each reported.stats as stat (stat.id)}
              {@render row(stat, [stat.middle === null ? null : said.middle(display(stat.middle)), stat.lowerIsBetter ? kit.lower : kit.higher])}
            {/each}
          </div>
        {/if}
        {#if reported.events.length}
          <div class="panel group" data-reported="events">
            <h2>{said.events}</h2>
            {#each reported.events as event (event.id)}
              {@render row(event, [event.times === null ? null : said.times(display(event.times))])}
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  {/if}
  {#if !looks}<Switch title={w.show} bind:checked state={status} onchange={toggle} />{/if}
</section>

<style>
  .periods { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .periods a { padding-inline: var(--space-4); background: var(--felt-raised); border-radius: var(--radius-button); text-decoration: none; color: var(--chalk); }
  .periods a[aria-current] { background: var(--chalk); color: var(--felt); }
  .metrics { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); }
  strong { font-size: var(--text-xl); }
  .panel { align-content: start; }
  .bar { background: var(--pay-light); height: var(--space-2); border-radius: var(--radius-button); }
</style>
