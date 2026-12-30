<!-- Steam helpful votes and sorting. The Xbox Game Pass pause menu uses compact rows. -->
<script lang="ts">
  import { SvelteMap } from "svelte/reactivity";
  import { onDestroy } from "svelte";
  import { loadPostReport, LookAgainRoom, type Hidden } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ReviewCard from "../../lib/ui/ReviewCard.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import { helpful, mutation, read, save, type Review, type Summary } from "./reviews.browser.ts";

  let {
    data,
    mode = "list",
    onwrite,
    onsignin,
    ondeleted,
  }: {
    data: Summary;
    mode?: "list" | "tile" | "glance";
    onwrite?: () => void;
    onsignin?: () => void;
    ondeleted?: () => void;
  } = $props();
  const words = getWords(),
    w = pickReviewWords(words.locale);
  const date = new Intl.DateTimeFormat(words.locale, { dateStyle: "medium", timeZone: "UTC" });
  const compact = $derived(mode === "glance");
  let sort = $state("helpful");
  let rows = $derived(data.reviews);
  let cursor = $derived(data.cursor);
  let phase = $state("");
  let language = $state(false);
  let report = $state<{ kind: "review" | "answer"; id: string; load: ReturnType<typeof loadPostReport> }>();
  let votes = $state<Record<string, Pick<Review, "yes" | "no" | "voted">>>({});
  let status = $state<Record<string, string>>({});
  const actions = new SvelteMap<string, ReturnType<typeof mutation>>();
  let generation = 0;
  onDestroy(() => {
    generation++;
    for (const action of actions.values()) action.leave();
  });
  const shown = $derived(
    mode === "list"
      ? [...(data.mine?.hidden ? [data.mine] : []), ...rows]
      : [...(data.mine ? [data.mine] : []), ...rows.filter(r => !r.mine)].slice(0, compact ? 4 : data.mine ? 2 : 1),
  );
  async function load(next: string, more = false) {
    const attempt = ++generation;
    sort = next;
    phase = more ? "loadingMore" : "loading";
    if (!more) {
      rows = [];
      cursor = null;
    }
    try {
      const result = await read(data.slug, sort, more ? cursor : null);
      if (generation !== attempt) return;
      rows = more ? [...rows, ...result.reviews.filter(r => !rows.some(old => old.id === r.id))] : result.reviews;
      cursor = result.cursor;
      phase = "";
    } catch {
      if (generation === attempt) phase = more ? "moreFailed" : "failed";
    }
  }
  function act(row: Review, vote?: string) {
    if (!data.signedIn) return onsignin?.();
    const { id } = row;
    if (status[id] === "saving") return;
    const action = actions.get(id) ?? mutation();
    actions.set(id, action);
    const choice = vote === (votes[id] ?? row).voted ? null : vote;
    status[id] = "saving";
    let result: Pick<Review, "yes" | "no" | "voted">;
    action.run(
      choice ?? "none",
      async key => {
        if (!vote) return (await save(data.slug, key, null)).ok;
        const response = await helpful(id, key, choice ?? null);
        if (response.ok) result = await response.json();
        return response.ok;
      },
      ok => {
        status[id] = ok ? "" : "failed";
        if (ok && vote) votes[id] = result;
        if (ok && !vote) ondeleted?.();
      },
    );
  }
  function flag(kind: "review" | "answer", id: string) {
    if (!data.signedIn) return onsignin?.();
    report = { kind, id, load: loadPostReport() };
  }
  const line = (hidden: Hidden) => (hidden === "checking" ? words.common.checking : w.takenDown);
  function when(post: { madeAt: Date; changedAt: Date }) {
    return [date.format(new Date(post.madeAt)), +new Date(post.changedAt) > +new Date(post.madeAt) && w.changed]
      .filter(Boolean)
      .join(" · ");
  }
</script>

<div data-review-list data-sort={sort} data-state={phase || (shown.length ? "ready" : "empty")}>
  {#if mode === "list"}
    <Chips
      label={w.title}
      value={[sort]}
      chips={Object.entries(w.sort).map(([value, label]) => ({ value, label }))}
      onpick={value => load(value)}
    />
  {/if}
  {#each shown as row (row.id)}
    {@const vote = votes[row.id] ?? row}
    {@const answer = row.answer}
    <ReviewCard
      name={row.name}
      face={row.photo ? "/media/" + row.photo : undefined}
      stars={row.stars}
      when={[
        row.showsPlayed && row.playedSeconds && w.played(w.time(row.playedSeconds)),
        row.fromPlaytest && w.fromPlaytest,
        when(row),
      ]
        .filter(Boolean)
        .join(" · ")}
      text={row.words ?? ""}
      own={row.mine}
      {compact}
      hidden={row.hidden ? line(row.hidden) : undefined}
      yes={vote.yes}
      no={vote.no}
      voted={vote.voted === "yes" || vote.voted === "no" ? vote.voted : undefined}
      helpfulState={status[row.id] || vote.voted || "none"}
      onhelpful={value => act(row, value)}
      onchange={onwrite}
      ondelete={() => act(row)}
      onreport={() => flag("review", row.id)}
      maker={w.maker}
      answer={answer
        ? { who: answer.name, text: answer.words, when: answer.hidden ? line(answer.hidden) : when(answer) }
        : undefined}
      onanswer={!data.maker && !answer?.hidden ? () => flag("answer", row.id) : undefined}
    />
    {#if status[row.id] === "failed"}<p role="alert">{w.failed}</p>{/if}
    {#if row.hidden === "down" && row.mine}<LookAgainRoom kind="review" id={row.id} />{/if}
    {#if answer?.hidden === "down"}<LookAgainRoom kind="answer" id={row.id} />{/if}
  {/each}
  {#if phase === "loading"}<Spinner />
  {:else if phase === "failed" || phase === "moreFailed"}
    <p role="alert">{w.loadFailed}</p>
    <Button onclick={() => load(sort, phase === "moreFailed")}>{words.common.tryAgain}</Button>
  {:else if mode === "list" && cursor}
    <Button wide state={phase === "loadingMore" ? "busy" : "rest"} onclick={() => load(sort, true)}>{w.more}</Button>
  {:else if !shown.length}<p>{w.none}</p>{/if}
</div>
{#if report}
  {#await report.load then PostReport}
    <PostReport
      kind={report.kind}
      id={report.id}
      onclose={() => (report = undefined)}
      onlanguage={() => (language = true)}
    />
  {:catch}
    <Button onclick={() => report && flag(report.kind, report.id)}>{words.common.tryAgain}</Button>
  {/await}
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  [data-review-list] {
    display: grid;
    gap: var(--space-2);
    grid-template-columns: minmax(0, 1fr);
  }
</style>
