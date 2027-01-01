<script lang="ts">
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { sortedBy } from "./finding.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, waited, visit, type Queue } from "./views.ts";
  let { onback, view }: { onback?: () => void; view: Queue } = $props();
  const { staff: w, checks, gameFiles, locale } = pickMakerWords(getWords().locale),
    words = pickStaffWords(locale),
    q = words.queue,
    selling = pickSellingWords(locale);
  const by = $derived(sortedBy(view.waiting));
  /** What waits, with a game's languages in one row where its oldest one stands, once there are two or more. */
  const listings = $derived.by(() => {
    const spoken = (slug: string) => view.listings.filter(one => one.kind === "language" && one.game.slug === slug);
    return view.listings.flatMap(item => {
      const together = item.kind === "language" ? spoken(item.game.slug) : [];
      if (together.length < 2) return [{ ...item, to: "/staff/store/" + item.id }];
      return together[0]!.id === item.id
        ? [
            {
              ...item,
              name: words.spoken.count(together.length),
              change: together.every(({ change }) => change),
              to: `/staff/games/${item.game.slug}/languages`,
            },
          ]
        : [];
    });
  });
</script>

<StaffPage
  {onback}
  title={w.queue}
  room="games"
  back="/staff/desk"
  phase={view.waiting.length || view.listings.length ? "ready" : "empty"}
>
  {#if view.waiting.length || !view.listings.length}
    <Tile title={checks.list(view.waiting.length)}>
      {#if by !== "plain"}<p>{q[by]}</p>{/if}
      {#each view.waiting as item (item.game)}
        <Row
          title={item.name}
          value={item.seen && q.states[item.seen]}
          line={[item.maker, w.kind[item.kind], waited(item.since, view.now, locale)].join(" · ")}
          icon={item.flagged ? "flag" : "games"}
          onclick={() => visit("/staff/games/" + item.game)}
        >
          {#snippet below()}{#if item.flagged}<b>{gameFiles.flagged}</b>{/if}{/snippet}
        </Row>
      {/each}
    </Tile>
  {/if}
  {#if view.listings.length}
    <Tile title={selling.state.waiting}>
      {#each listings as item (item.id)}
        <Row
          title={item.name}
          value={item.change ? selling.change : undefined}
          icon={{ extra: "bag", achievement: "star", language: "globe", edition: "games" }[item.kind] as "bag"}
          line={[selling.check[item.kind], item.game.name, item.maker, waited(item.since, view.now, locale)].join(
            " · ",
          )}
          onclick={() => visit(item.to)}
        />
      {/each}
    </Tile>
  {/if}
  {#snippet side()}
    <Tile title={w.friday}>
      <small>{dayOf(view.week.day, locale)}</small>
      <b>{w.seats(view.week.taken, view.week.seats)}</b>
      <ProgressBar value={view.week.taken / view.week.seats} label={w.friday} />
    </Tile>
  {/snippet}
</StaffPage>

<style>
  :global(.staff .row .below:empty) {
    display: none;
  }
</style>
