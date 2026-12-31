<!-- The Owner's Numbers: how many people play Ruken, join it and come back. Totals only, of what Ruken keeps already.
     Reference: Xbox Game Pass tiles, with the numbers laid out as Studio's Numbers has them (studio.html #r-numbers). -->
<script lang="ts">
  import StatTile from "../../lib/ui/StatTile.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { NumbersView } from "./rooms/numbers.browser.ts";
  import StaffPage from "./StaffPage.svelte";

  let { view, onback }: { view: NumbersView; onback?: () => void } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.numbers;
  const n = (value: number) => value.toLocaleString(locale);
  const day = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "America/Chicago" });
  const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);
  const after = (days: number) => w.after[days as keyof typeof w.after];
  const share = (part: number) => (view.clips.shown ? w.share(percent(part, view.clips.shown)) : undefined);
</script>

<StaffPage {onback} title={words.rooms.numbers} room="numbers" back="/staff/desk" phase="ready">
  <p>{w.line}</p>
  <Tile title={w.players}>
    <div class="stats">
      <StatTile label={w.day} value={n(view.players.day)} />
      <StatTile label={w.week} value={n(view.players.week)} />
      <StatTile label={w.month} value={n(view.players.month)} line={w.before(n(view.players.monthBefore))} />
      <StatTile label={w.minutes} value={view.minutes === null ? w.none : n(view.minutes)} />
    </div>
  </Tile>
  <Tile title={w.joined}>
    <div class="stats">
      <StatTile label={w.week} value={n(view.joined.week)} />
      <StatTile label={w.month} value={n(view.joined.month)} line={w.before(n(view.joined.monthBefore))} />
      <StatTile label={w.all} value={n(view.joined.all)} line={w.waiting(n(view.joined.waiting))} />
    </div>
  </Tile>
  <Tile title={w.back}>
    <p>{w.backLine}</p>
    <div class="stats">
      {#each view.back as { days, of, came } (days)}
        <StatTile
          label={after(days)}
          value={of ? percent(came, of) + "%" : w.none}
          line={of ? w.of(n(came), n(of)) : undefined}
        />
      {/each}
    </div>
  </Tile>
  {#snippet side()}
    <Tile title={w.clips}>
      <p>{w.clipsLine}</p>
      <div class="stats">
        <StatTile label={w.shown} value={n(view.clips.shown)} />
        <StatTile label={w.watched} value={n(view.clips.watched)} line={share(view.clips.watched)} />
        <StatTile label={w.tapped} value={n(view.clips.tapped)} line={share(view.clips.tapped)} />
      </div>
    </Tile>
    <Tile title={w.games}>
      <div class="stats">
        <StatTile label={w.live} value={n(view.games.live)} line={w.makers(n(view.games.makers))} />
        <StatTile label={w.out} value={n(view.games.out)} />
      </div>
    </Tile>
    <Tile title={w.weeks}>
      <table>
        <thead>
          <tr>
            <th scope="col">{w.from}</th><th scope="col">{w.joined}</th><th scope="col">{w.players}</th><th scope="col">
              {w.plays}
            </th>
          </tr>
        </thead>
        <tbody>
          {#each view.weeks.toReversed() as { from, joined, players, plays } (from)}
            <tr>
              <th scope="row">{day.format(new Date(from + "T18:00:00Z"))}</th><td>{n(joined)}</td><td>{n(players)}</td><td>
                {n(plays)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </Tile>
  {/snippet}
</StaffPage>

<style>
  p {
    margin: 0;
    color: var(--sage);
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--space-2);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
    overflow-wrap: normal;
  }
  th,
  td {
    padding: var(--space-2) var(--space-1);
    text-align: right;
    vertical-align: bottom;
  }
  th {
    color: var(--sage);
    font: var(--weight-text) var(--text-sm)/var(--line-tight) var(--font-text);
  }
  th:first-child {
    text-align: left;
  }
  tbody tr {
    border-top: var(--line) solid var(--felt);
  }
</style>
