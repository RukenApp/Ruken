<!-- Xbox Game Pass activity list, studio.html#s-inbox -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { page as shown } from "$app/state";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import type { Show, StudioPage } from "../gethelp/gethelp.browser.ts";
  import { kept } from "../profiles/profiles.browser.ts";
  import type { MoneyNotice } from "./money/notices.ts";
  import "./studio.css";
  import { timedFetch } from "../../lib/machines/budget.ts";

  let {
    inbox,
    money = [],
    moneyFailed = false,
    show,
    onfilter,
    onretry,
  }: {
    inbox: StudioPage | null;
    /** What it tells about money, already written. */ money?: MoneyNotice[];
    /** Some of that didn't load. */ moneyFailed?: boolean;
    show: Show;
    onfilter?: (show: string) => void;
    onretry?: () => void;
  } = $props();
  const { locale } = getWords(),
    { inbox: w } = pickMakerWords(locale),
    { ago } = pickTalkWords(locale);
  const chips = Object.entries(w.filters).map(([value, label]) => ({ value, label }));
  const asks = $derived(money.filter(({ needs }) => needs !== null));
  const news = $derived(
    [
      ...(inbox?.notices ?? []),
      ...money.flatMap(one => (one.needs === null && one.at !== null ? { ...one, at: one.at } : [])),
    ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)),
  );
  let rows = $derived(inbox?.rows ?? []),
    next = $derived(inbox?.next);
  let loading = $state(false),
    failed = $state(false);
  let request: AbortController | undefined;
  $effect(() => {
    void inbox;
    loading = failed = false;
    return () => request?.abort();
  });
  async function more() {
    if (!next || loading) return;
    request = new AbortController();
    const { signal } = request;
    loading = true;
    failed = false;
    try {
      const response = await timedFetch(
        "/api/inbox/studio?" + new URLSearchParams({ show, before: next, as: String(shown.data.as ?? "me") }),
        { signal },
      );
      if (!response.ok) throw new Error();
      const page: StudioPage = await response.json();
      if (signal.aborted) return;
      const seen = new Set(rows.map(row => row.id));
      rows = [...rows, ...page.rows.filter(row => !seen.has(row.id))];
      next = page.next;
    } catch {
      if (!signal.aborted) failed = true;
    } finally {
      if (!signal.aborted) loading = false;
    }
  }
</script>

<section
  class="studio social rk-solid"
  data-studio-inbox
  data-state={!inbox || failed || moneyFailed
    ? "failed"
    : rows.length || asks.length || news.length
      ? "ready"
      : show === "everything"
        ? "empty"
        : "nomatch"}
>
  <div class="group">
    <h1>{w.title}</h1>
    {#if inbox}<p class="hint">{w.hint(inbox.studio)}</p>{/if}
  </div>
  <Chips {chips} value={[show]} label={w.title} onpick={onfilter} />
  {#if inbox}
    {#if moneyFailed}
      <div class="group" data-money-failed>
        <p class="issue" role="alert">{w.moneyFailed}</p>
        <Button variant="quiet" onclick={onretry}>{w.retry}</Button>
      </div>
    {/if}
    {#if asks.length}
      <div class="panel group" data-needs>
        <h2>{w.filters.needs}</h2>
        {#each asks as { id, at, title, line, needs, href, icon, face, photo } (id)}
          {@const time = at === null ? null : ago(Date.parse(inbox.asOf) - Date.parse(at))}
          {#snippet picture()}<Face name={face!} src={photo ?? undefined} size="small" />{/snippet}
          <a class="told rk-row" href={resolve(href as PathnameWithSearchOrHash)}>
            <Row
              {title}
              line={line && time ? w.line(line, time) : (line ?? time ?? undefined)}
              value={needs!}
              {icon}
              picture={face === null ? undefined : picture}
              fresh
            />
          </a>
        {/each}
      </div>
    {/if}
    {#if rows.length}
      <div class="panel group">
        {#each rows as row (row.id)}
          {@const needs = row.quote !== null}
          {@const time = ago(Date.parse(inbox.asOf) - Date.parse(row.at))}
          <a class="rk-row" href={resolve(kept(`/make/inbox/help/${row.id}`))}>
            <Row
              title={needs ? w.needs(row.player, row.game) : w.fixed(row.player)}
              line={w.line(row.quote === null ? row.game : w.quote(row.quote), time)}
              value={needs ? w.answer : undefined}
              fresh={needs}
            >
              {#snippet picture()}<Face name={row.player} src={row.photo ?? undefined} size="small" />{/snippet}
            </Row>
          </a>
        {/each}
      </div>
    {:else if !moneyFailed && !asks.length && !news.length}
      <div class="panel group">
        <h2>{w.empty}</h2>
        <p class="hint">{show === "everything" ? w.emptyHint : w.nomatch}</p>
      </div>
    {/if}
  {/if}
  {#if failed || !inbox}<p class="issue" role="alert">{w.failed}</p>{/if}
  {#if !inbox || next}
    <Button variant="quiet" state={loading ? "busy" : "rest"} busyWord={w.loading} onclick={inbox ? more : onretry}>
      {failed || !inbox ? w.retry : w.more}
    </Button>
  {/if}
  {#if inbox && news.length}
    <div class="panel group" data-news>
      <h2>{w.filters.news}</h2>
      {#each news as one (one.id)}
        {@const { fresh } = one}
        {@const time = ago(Date.parse(inbox.asOf) - Date.parse(one.at))}
        <div class="told">
          {#if one.kind === "listing"}
            {@const { why } = one}
            {#snippet below()}{why}{/snippet}
            <Row
              href={one.opens ? resolve(`/make/${one.slug}/${one.opens}?inbox` as PathnameWithSearchOrHash) : undefined}
              title={one.accepted ? w.passed(one.name) : w.sentBack(one.name)}
              line={w.line(one.game, time)}
              {fresh}
              icon={one.accepted ? "check" : "info"}
              below={why ? below : undefined}
            />
          {:else if one.kind === "money"}
            <Row
              href={resolve(one.href as PathnameWithSearchOrHash)}
              title={one.title}
              line={one.line ? w.line(one.line, time) : time}
              {fresh}
              icon={one.icon}
            />
          {:else}
            <Row
              title={one.title ??
                (Object.hasOwn(w.told, one.kind) ? w.told[one.kind as keyof typeof w.told] : w.toldOther)}
              line={time}
              {fresh}
              icon={one.kind.startsWith("message")
                ? "flag"
                : ["appeal_changed", "joined"].includes(one.kind) || one.kind.endsWith("_back")
                  ? "check"
                  : "info"}
            />
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</section>

<style>
  section {
    max-height: calc(100dvh - var(--top-row-height) - var(--menu-clear));
    overflow: auto;
    scroll-padding: var(--space-3);
  }
  .studio a {
    text-decoration: none;
  }
  .studio a.rk-row {
    padding-inline: var(--space-1);
  }
  .studio a :global(.row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: var(--space-2);
  }
  .told :global(.mark) {
    width: var(--face-small);
    height: var(--face-small);
  }
  .told :global(.row) {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-2);
  }
  .told :global(a.row) {
    grid-template-columns: auto minmax(0, 1fr) auto;
  }
  .told :global(.below) {
    overflow-wrap: anywhere;
    font-size: var(--text-sm);
  }
  .studio :is(a, .told) :global(.words) {
    grid-template-columns: minmax(0, 1fr);
  }
  .studio a :global(.value) {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
  }
  @media (max-width: 37.5rem) {
    .studio a :global(.row) {
      grid-template-columns: auto minmax(0, 1fr);
    }
    .studio a :global(.value) {
      grid-column: 2;
    }
    .studio :global(.rk-chip) {
      padding-inline: var(--space-2);
      font-size: var(--text-sm);
    }
  }
</style>
