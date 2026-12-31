<!-- Xbox Game Pass, studio.html#r-numbers. What a game reports is in the cards of the rest: no mockup draws its stats and events. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickNumbersWords } from "../../lib/words/numbers/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { shareVia } from "../feed/feed.browser.ts";
  import type { Group } from "../games/games.browser.ts";
  import { post } from "./answers.ts";
  import { cash } from "./extras.ts";
  import { downloadStatement } from "./money/download.ts";
  import {
    chartOf,
    deeperRows,
    METRICS,
    moneyRows,
    type Award,
    type Earned,
    type Figure,
    type Figures,
    type Made,
    type Metric,
    type Reported,
    type ReportedRow,
    type Scored,
  } from "./numbers.ts";
  import type { Game } from "./rooms.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { percentOf, together } from "../../lib/words/together.ts";

  const periods = ["7d", "28d", "12m", "all"] as const;
  const { locale, list, common, feed } = getWords();
  const { numbers: w, rooms: r, studio } = pickMakerWords(locale);
  const { numbers: said, achievements, kit, store } = pickSellingWords(locale);
  const deep = pickNumbersWords(locale);
  const labels = { nextDay: w.nextDay, afterWeek: w.week, afterMonth: w.month };
  type Saved = "saved" | "failed" | null;
  let {
    game,
    figures,
    earned = null,
    made = null,
    scored = null,
    reported = null,
    looks = false,
    sample = null,
  }: {
    /** They can't change anything here. */
    looks?: boolean;
    game: Game;
    figures: Figures;
    earned?: Earned;
    made?: Made;
    scored?: Scored;
    reported?: Reported | "failed" | null;
    /** For the catalogue: what became of the last spreadsheet. */
    sample?: Saved;
  } = $props();
  let checked = $state(untrack(() => figures.showsPlayerCount));
  let status = $state<"rest" | "saving" | "failed">("rest");
  const loadSend = () => import("../sends/sends.browser.ts");
  let sharing = $state<ReturnType<typeof loadSend>>();
  let saving = $state(false),
    saved = $state<Saved>(untrack(() => sample));
  const base = $derived("/make/" + game.slug);
  const metrics = METRICS.filter(metric => metric !== "newWishlists" || !hides("early"));
  const chart = $derived(figures.state === "ready" ? chartOf(figures.daily) : null);
  const rows = $derived(figures.state === "ready" && figures.deeper ? deeperRows(figures.deeper, deep, locale) : null);
  const money = $derived(made && made !== "failed" ? moneyRows(made, deep) : null);
  const stars = (score: number) => score.toLocaleString(locale, { minimumFractionDigits: 1 });
  const dates = { timeZone: "UTC" } as const;
  const date = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric", ...dates });
  const short = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", ...dates });
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", ...dates }),
    wholeDay = new Intl.DateTimeFormat(locale, { weekday: "long", ...dates });
  const dayName = (day: string) => (figures.period === "7d" ? wholeDay : date).format(new Date(day));
  function display(value: Figure, time = false, percent = false) {
    return typeof value === "string"
      ? value
      : time
        ? r.minutes(Math.round(value / 60000))
        : percent
          ? percentOf(value, locale)
          : value.toLocaleString(locale);
  }
  const people = (value: Figure) => (typeof value === "number" ? deep.people(display(value), value) : value);
  const awardOf = (award: NonNullable<Award>) =>
    typeof award === "string"
      ? award
      : award.percent === null
        ? award.name
        : award.name + " · " + display(award.percent, false, true);
  /** The change from the days before, and in the first card also what it is a change from. */
  function changed(metric: Metric, change: number) {
    const says = (change > 0 ? "+" : "") + display(change, metric === "timePerPlayerMs", metric !== "timePerPlayerMs");
    return metric === "peoplePlayed" && figures.period !== "all" ? deep.onLast[figures.period](says) : says;
  }
  function moved(score: number, before: number) {
    const { up, down, same } = deep.reviews.moved;
    return score === before ? same : (score > before ? up : down)(stars(before));
  }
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
  async function save() {
    if (saving) return;
    saving = true;
    saved = null;
    try {
      await downloadStatement(resolve("/make/[game]/numbers/file", { game: game.slug }) + "?period=" + figures.period);
      saved = "saved";
    } catch {
      saved = "failed";
    } finally {
      saving = false;
    }
  }
</script>

{#snippet row({ name, people, stopped }: ReportedRow, facts: (string | null)[])}
  {@const line = [...facts, stopped ? kit.stopped : null].filter(fact => fact !== null).join(" · ")}
  <div class="group">
    <div class="split">{name}<b>{typeof people === "number" ? said.people(display(people), people) : people}</b></div>
    {#if line}<span class="hint">{line}</span>{/if}
  </div>
{/snippet}

{#snippet bar(
  label: string,
  value: Figure,
  {
    percent = false,
    of = 100,
    hint,
    says,
  }: { percent?: boolean; of?: number; hint?: string | null; says?: string } = {},
)}
  <li class="hb">
    <span>{label}</span><b>{says ?? display(value, false, percent)}</b>
    {#if typeof value === "number"}<i style:width="max({(100 * Math.max(0, value)) / of}%, 1%)"></i>{/if}
    {#if hint}<span class="hint small">{hint}</span>{/if}
  </li>
{/snippet}

{#snippet groups(name: string, title: string, all: Group[])}
  <div class="panel group" data-deeper={name}>
    <h2>{title}</h2>
    {#if all.length}<ul class="hbars">
        {#each all as { key, share } (key)}{@render bar(key, share, { percent: true })}{/each}
      </ul>
    {:else}<p class="hint">{deep.none}</p>{/if}
  </div>
{/snippet}

<RoomTop href={base} label={game.name}>
  {#snippet buttons()}
    {#if figures.state === "ready"}
      <Button
        variant="plain"
        state={saving ? "busy" : saved === "failed" ? "failed" : "rest"}
        busyWord={deep.sheet.making}
        onclick={save}
        aria-label={saving || saved === "failed" ? undefined : deep.sheet.get}
      >
        <span class="long">{deep.sheet.get}</span><span class="short">{deep.sheet.short}</span>
      </Button>
    {/if}
  {/snippet}
</RoomTop>
<section id="r-numbers" class="studio rooms rk-solid" data-state={figures.state}>
  <h1>{r.numbers}</h1>
  <nav class="periods" aria-label={r.numbers}>
    {#each periods as period, i (period)}
      <a
        href={resolve(base + "/numbers?period=" + period)}
        aria-current={figures.period === period ? "page" : undefined}
      >
        {w.periods[i]}{#if figures.period === period}<Icon name="check" size="small" />{/if}
      </a>
    {/each}
  </nav>
  {#if figures.state === "empty"}
    <div class="group">
      <h2>{w.empty}</h2>
      <p class="hint">{deep.emptyLine(game.name)}</p>
      {#if game.state === "live"}<div>
          <Button
            onclick={() => {
              sharing = loadSend();
            }}
          >
            <Icon name="share" size="small" />{deep.share(game.name)}
          </Button>
        </div>{/if}
    </div>
  {:else}
    <div class="metrics">
      {#each metrics as metric (metric)}
        {@const change = figures.change[metric]}
        <div class="panel group">
          <span class="hint">
            {{
              peoplePlayed: w.played,
              newPlayers: w.newPlayers,
              cameBack: w.cameBack,
              timePerPlayerMs: w.time,
              newWishlists: w.wishlists,
            }[metric]}
          </span>
          <strong>{display(figures[metric], metric === "timePerPlayerMs")}</strong>
          {#if metric === "cameBack" && typeof figures.cameBack === "number" && typeof figures.peoplePlayed === "number"}
            <span class="hint small">
              {deep.ofPlayers(display(Math.round((100 * figures.cameBack) / figures.peoplePlayed), false, true))}
            </span>
          {:else if change !== null}<span class="hint small" class:up={change > 0} title={r.comparison}>
              {changed(metric, change)}
            </span>{/if}
        </div>
      {/each}
      {#if earned}
        <div class="panel group" data-earned>
          <span class="hint">{said.earned}</span>
          {#if earned === "failed"}<p>{list.didntLoad}</p>
          {:else}
            <strong>{cash(earned.cents, locale)}</strong>
            {#if earned.change !== null}<span class="hint small" class:up={earned.change > 0} title={r.comparison}>
                {earned.change > 0 ? "+" : ""}{display(earned.change, false, true)}
              </span>{/if}
            <span class="hint small">{said.fees}</span>
          {/if}
        </div>
      {/if}
    </div>
    <div class="panel group" data-daily>
      <h2>{w.daily}</h2>
      {#if chart}
        <!-- The same days with their numbers are in the list under it, for everybody who can't read a column. -->
        <div class="chart" aria-hidden="true">
          <div
            class="columns7"
            class:month={chart.days.length > 8}
            class:year={chart.days.length > 62}
            style:--days={chart.days.length}
          >
            {#each chart.days as { day, people: count } (day)}
              <i
                title={dayName(day) + ": " + people(count)}
                class:few={typeof count === "string"}
                style:height={typeof count === "number" ? (100 * count) / chart.most + "%" : null}
              ></i>
            {/each}
          </div>
          <div class="days7">
            {#if chart.days.length <= 8}{#each chart.days as { day } (day)}<span>
                  {weekday.format(new Date(day))}
                </span>{/each}
            {:else}<span>{short.format(new Date(chart.days[0]!.day))}</span><span>
                {short.format(new Date(chart.days.at(-1)!.day))}
              </span>{/if}
          </div>
        </div>
        {#if chart.best}<p class="hint">
            {deep.best(dayName(chart.best.day), display(chart.best.people), chart.best.people)}
          </p>{/if}
        <details>
          <summary>{deep.everyDay}</summary>
          <ul class="every">
            {#each figures.daily as { day, people: count } (day)}
              <li class="split"><time datetime={day}>{date.format(new Date(day))}</time><b>{people(count)}</b></li>
            {/each}
          </ul>
        </details>
      {:else}<p>{w.empty}</p>{/if}
    </div>
    {#if rows?.since}<p class="hint" data-since>{deep.since(date.format(new Date(rows.since)))}</p>{/if}
    <div class="tiles">
      {#if rows}
        <div class="panel group" data-deeper="feed">
          <h2>{deep.feed.title}</h2>
          <p class="hint">{deep.feed.lede}</p>
          <ul class="hbars">
            {#each rows.feed as { label, value, hint } (label)}{@render bar(label, value, {
                of: rows.most,
                hint,
              })}{/each}
          </ul>
        </div>
        <div class="panel group" data-deeper="clips">
          <h2>{deep.clips.title}</h2>
          <p class="hint">{deep.clips.lede}</p>
          <ul class="cliprows">
            {#each rows.clips as { name, line, poster, wide, best } (name)}
              <li>
                <img src={poster} alt="" loading="lazy" class:wide />
                <span>
                  <b>{name}</b>{#if best}<span class="best">{deep.clips.best}</span>{/if}<span class="hint small">
                    {line}
                  </span>
                </span>
              </li>
            {:else}<li class="hint">{deep.none}</li>{/each}
          </ul>
        </div>
      {/if}
      <div class="panel group" data-retention>
        <h2>{w.retention}</h2>
        <ul class="hbars">
          {#each Object.entries(figures.retention) as [key, value] (key)}{@render bar(
              labels[key as keyof typeof labels],
              value,
              { percent: true },
            )}{/each}
        </ul>
        {#if figures.alike}<p class="hint">{deep.alike(game.name, display(figures.alike, false, true))}</p>{/if}
      </div>
      {#if rows}
        {@render groups("sources", deep.sources.title, rows.sources)}
        {@render groups("devices", deep.devices.title, rows.devices)}
        {@render groups("places", deep.places.title, rows.places)}
      {/if}
      {#if made === "failed" && earned !== "failed"}
        <div class="panel group" data-made="failed">
          <h2>{deep.money.title}</h2>
          <p>{list.didntLoad}</p>
        </div>
      {:else if made !== "failed" && money}
        <div class="panel group" data-made>
          <h2>{deep.money.title}</h2>
          <ul class="hbars">
            {#each money as { id, name, cents, sold } (id)}
              {@render bar(name, cents, {
                of: Math.max(1, money[0]!.cents),
                says: cash(cents, locale),
                hint: sold === null ? deep.money.poolLine : store.sold(display(sold), sold),
              })}
            {/each}
          </ul>
          <p class="hint">{deep.money.rule}</p>
        </div>
      {/if}
      {#if scored === "failed"}
        <div class="panel group" data-scored="failed">
          <h2>{deep.reviews.title}</h2>
          <p>{list.didntLoad}</p>
        </div>
      {:else if scored}
        <div class="panel group" data-scored>
          <h2>{deep.reviews.title}</h2>
          {#if scored.score === null}<p class="hint">{deep.reviews.few}</p>
          {:else}<div class="split">
              {deep.reviews.score}<b>
                {stars(scored.score)}{#if scored.before !== null}{" · " + moved(scored.score, scored.before)}{/if}
              </b>
            </div>{/if}
          {#if scored.fresh !== null}<div class="split">{deep.reviews.fresh}<b>{display(scored.fresh)}</b></div>{/if}
          <div class="split">{deep.reviews.all}<b>{display(scored.all)}</b></div>
        </div>
      {/if}
      {#if reported === "failed"}
        <div class="panel group" data-reported="failed">
          <h2>{said.events}</h2>
          <p>{list.didntLoad}</p>
        </div>
      {:else if reported}
        <!-- An achievement and a best are kept for good, so these two cards are of all time in every period. -->
        {#if !hides("store")}<div class="panel group" data-reported="achievements">
            <h2>{achievements.title}</h2>
            <span class="hint">{w.periods[3]}</span>
            {#if reported.most}<div class="split">{said.most}<b>{awardOf(reported.most)}</b></div>{:else}<p>
                {said.none}
              </p>{/if}
            {#if reported.rarest}<div class="split">{said.rarest}<b>{awardOf(reported.rarest)}</b></div>{/if}
          </div>{/if}
        {#if reported.stats.length}
          <div class="panel group" data-reported="stats">
            <h2>{said.stats}</h2>
            <span class="hint">{w.periods[3]}</span>
            {#each reported.stats as stat (stat.id)}
              {@render row(stat, [
                stat.middle === null ? null : said.middle(display(stat.middle)),
                stat.lowerIsBetter ? kit.lower : kit.higher,
              ])}
            {/each}
          </div>
        {/if}
        {#if reported.events.length}
          <div class="panel group" data-reported="events">
            <h2>{said.events}</h2>
            {#each reported.events as event (event.id)}
              {@render row(event, [
                event.times === null ? null : said.times(display(event.times), Number(event.times)),
              ])}
            {/each}
          </div>
        {/if}
      {/if}
    </div>
  {/if}
  {#if !looks}<Switch title={w.show} bind:checked state={status} onchange={toggle} />{/if}
  <p class="hint">{together(deep.privacy, (money || scored) && deep.exact)}</p>
</section>
{#if sharing}
  {@const link = page.url.origin + "/g/" + game.slug}
  {@const onclose = () => {
    sharing = undefined;
  }}
  {#await sharing then { SendCard }}
    <SendCard
      game={game.slug}
      name={game.name}
      signedIn
      {link}
      {onclose}
      onway={key => shareVia(key, feed.message(game.name), link)}
    />
  {:catch}
    <Card open look="solid" title={list.didntLoad} {onclose}>
      <Button
        onclick={() => {
          sharing = loadSend();
        }}
      >
        {common.tryAgain}
      </Button>
    </Card>
  {/await}
{/if}
{#if saved}
  {#key saved}<Toast
      message={saved === "saved" ? deep.sheet.ready : deep.sheet.failed}
      kind={saved === "saved" ? "plain" : "note"}
      stays={sample !== null}
    />{/key}
{/if}

<style>
  .short {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .long {
      display: none;
    }
    .short {
      display: inline;
    }
  }
  .periods {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  .periods a {
    padding-inline: var(--space-4);
    background: var(--felt-raised);
    border-radius: var(--radius-button);
    text-decoration: none;
    color: var(--chalk);
  }
  .periods a[aria-current] {
    color: var(--pay-light);
    box-shadow: inset 0 0 0 var(--line) var(--pay-light);
  }
  .metrics {
    display: grid;
    gap: var(--space-3);
    grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  }
  .metrics:not(:lang(en)) {
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
  }
  strong {
    font-size: var(--text-xl);
  }
  [data-earned]:not(:lang(en)) strong {
    font-size: var(--text-lg);
  }
  .small {
    font-size: var(--text-sm);
  }
  .up {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  .panel {
    align-content: start;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .chart {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  .columns7 {
    display: grid;
    grid-template-columns: repeat(var(--days), minmax(0, 1fr));
    gap: var(--space-2);
    align-items: end;
    height: 10rem;
  }
  .columns7 i {
    background: var(--pay-light);
    border-radius: var(--radius-bar);
    min-height: var(--line);
  }
  /* A month still has a little room between its days. A year is drawn as one shape. */
  .columns7.month {
    gap: var(--line);
  }
  .columns7.year {
    gap: 0;
  }
  .columns7 .few {
    height: var(--space-2);
    opacity: 0.5;
  }
  .days7 {
    display: flex;
    justify-content: space-between;
    font-size: var(--text-sm);
    color: var(--sage);
  }
  .days7 span {
    text-align: center;
  }
  .days7 span:nth-last-child(n + 3),
  .days7 span:nth-child(n + 3) {
    flex: 1;
  }
  summary {
    min-height: var(--target-small);
    display: flex;
    align-items: center;
    width: fit-content;
    color: var(--pay-light);
    font-weight: var(--weight-strong);
    cursor: pointer;
  }
  .every {
    display: grid;
    gap: var(--space-2);
  }
  .hbars {
    display: grid;
    gap: var(--space-3);
  }
  .hb {
    display: grid;
    grid-template-columns: 9.5em minmax(0, 1fr) auto;
    gap: var(--space-1) var(--space-3);
    align-items: center;
  }
  .hb > * {
    grid-row: 1;
  }
  .hb b {
    grid-column: 3;
    text-align: right;
  }
  .hb i {
    grid-column: 2;
    height: 0.875rem;
    background: var(--pay-light);
    border-radius: var(--radius-bar);
  }
  .hb .small {
    grid-column: 2 / -1;
    grid-row: 2;
  }
  .cliprows {
    display: grid;
    gap: var(--space-3);
  }
  .cliprows li:not(.hint) {
    display: grid;
    grid-template-columns: 4rem minmax(0, 1fr);
    gap: var(--space-3);
    align-items: center;
  }
  .cliprows img {
    justify-self: center;
    width: 2.75rem;
    aspect-ratio: 9 / 16;
    object-fit: cover;
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  .cliprows .wide {
    width: 4rem;
    aspect-ratio: 16 / 9;
  }
  .cliprows .small {
    display: block;
  }
  .best {
    margin-inline-start: var(--space-2);
    padding: 0 var(--space-2);
    font-size: var(--text-sm);
    color: var(--chalk);
    background: var(--done);
    border-radius: var(--radius-box);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .metrics,
    .metrics:not(:lang(en)) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .hb {
      grid-template-columns: minmax(0, 1fr) auto;
    }
    .hb b {
      grid-column: 2;
    }
    .hb i {
      grid-column: 1 / -1;
      grid-row: 2;
    }
    .hb .small {
      grid-column: 1 / -1;
      grid-row: 3;
    }
  }
</style>
