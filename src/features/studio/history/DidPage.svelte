<!-- Xbox Game Pass activity list: who on a studio's team followed, liked, saved and changed what, by day. -->
<script lang="ts">
  import { timedFetch } from "../../../lib/machines/budget.ts";
  import { onMount, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import EmptyState from "../../../lib/ui/EmptyState.svelte";
  import Face from "../../../lib/ui/Face.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import LoadMore from "../../../lib/ui/LoadMore.svelte";
  import Row from "../../../lib/ui/Row.svelte";
  import Skeleton from "../../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickHistoryWords } from "../../../lib/words/history/index.ts";
  import { pickUsingWords } from "../../../lib/words/using/index.ts";
  import type { Act } from "../../studios/studios.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import type { DidList, DidRow } from "./did-rows.ts";
  import { lineOf, titleOf } from "./told.ts";
  import "../studio.css";

  let {
    name,
    as,
    now,
    list,
    zone: given,
  }: {
    /** The studio's. */ name: string;
    as: string;
    /** When the page was made. */ now: number;
    list: DidList;
    /** For the catalogue: whose clock the days and times are by. */ zone?: string;
  } = $props();
  const words = getWords(),
    { did: w } = pickUsingWords(words.locale),
    h = pickHistoryWords(words.locale);
  let held = $state.raw(untrack(() => list)),
    loading = $state<"ready" | "loadingMore" | "moreFailed">("ready"),
    // Only the reader's own browser knows their days.
    zone = $state(untrack(() => given));
  onMount(() => (zone ??= Intl.DateTimeFormat().resolvedOptions().timeZone));

  const dated = (list: DidList): DidList => ({
    ...list,
    rows: list.rows.map(row => {
      const at = new Date(row.at);
      return row.act ? { ...row, at, act: { ...row.act, at } } : { ...row, at, change: { ...row.change!, at } };
    }),
  });
  async function more() {
    if (loading === "loadingMore" || held.more === null) return;
    loading = "loadingMore";
    try {
      const response = await timedFetch(`/api/make/did?as=${as}&before=${held.more}`);
      if (!response.ok) throw new Error();
      const next = dated(await response.json());
      held = { more: next.more, rows: [...held.rows, ...next.rows] };
      loading = "ready";
    } catch {
      loading = "moreFailed";
    }
  }

  const undone = { follow: "unfollow", like: "unlike", save: "unsave" } as const;
  function said({ by, what, on, about }: Act) {
    return w[on ? what : undone[what]](by ? (by.me ? null : by.name) : w.left, about);
  }
  const days = $derived.by(() => {
    if (!zone) return [];
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, dateStyle: "short" }),
      date = new Intl.DateTimeFormat(words.locale, { timeZone: zone, dateStyle: "long" }),
      today = day.format(now),
      // A day before noon of today is always yesterday, also where the clocks changed in between.
      yesterday = new Date(Date.parse(today + "T12:00:00Z") - 86_400_000).toISOString().slice(0, 10);
    const found: { key: string; title: string; rows: DidRow[] }[] = [];
    for (const row of held.rows) {
      const key = day.format(row.at);
      if (found.at(-1)?.key !== key)
        found.push({
          key,
          title: key === today ? w.today : key === yesterday ? w.yesterday : date.format(row.at),
          rows: [],
        });
      found.at(-1)!.rows.push(row);
    }
    return found;
  });
  const time = $derived(new Intl.DateTimeFormat(words.locale, { timeZone: zone, timeStyle: "short" }));
</script>

<RoomTop href="/make/studio" label={name} />
<section class="studio rk-solid" id="did" data-state={!held.rows.length ? "empty" : zone ? "ready" : "loading"}>
  <h1>{w.title}</h1>
  {#if !held.rows.length}<EmptyState icon="clock" title={w.empty} line={w.emptyLine} />
  {:else if !zone}<Skeleton count={6} />
  {:else}
    {#each days as { key, title, rows } (key)}
      <section class="group" aria-labelledby="day-{key}">
        <h2 id="day-{key}">{title}</h2>
        <ul>
          {#each rows as { at, act, change } (act ? `a${act.id}` : `c${change!.id}`)}
            {@const by = act ? act.by : change!.by}
            <li data-act={act ? act.what : "change"}>
              <Row
                title={act ? said(act) : titleOf(change!, h)}
                line={act
                  ? `${w.as(name)} · ${time.format(at)}`
                  : lineOf(change!, now, h, words.locale, time.format(at))}
                href={act?.href ? resolve(act.href as PathnameWithSearchOrHash) : undefined}
              >
                {#snippet picture()}<Face name={by?.name ?? w.left} src={by?.photo ?? undefined} />{/snippet}
              </Row>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    {#if held.more !== null}<LoadMore
        now={loading}
        more={h.page.more}
        failed={h.page.moreFailed}
        onmore={more}
        onretry={more}
      />{/if}
  {/if}
  <p class="hint only"><Icon name="lock" size="small" /><span>{w.only(name)}</span></p>
</section>

<style>
  .group > h2 {
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  ul {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li > :global(.row) {
    display: flex;
    margin: 0;
    padding-inline: var(--space-4);
    border: 0;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .only {
    display: flex;
    gap: var(--space-2);
  }
  .only > :global(.icon) {
    flex: none;
  }
</style>
