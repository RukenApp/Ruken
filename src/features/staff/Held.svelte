<!-- Held: what our checks stopped, for a person to decide (staff.html #holdp). Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import HeldCard from "./HeldCard.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import type { HeldQueue, HeldRow, HeldShow } from "./rooms/held.browser.ts";
  import StaffPage from "./StaffPage.svelte";

  type Phase = "loading" | "ready" | "empty" | "failed" | "more" | "more-failed";
  type Go = "show" | "keep-out";
  type Result = "done" | "gone" | "own" | "no_file" | "limited" | "failed";
  type Ask = { go: Go; rows: HeldRow[] };
  let { view, onback, sample }: {
    view: HeldQueue; onback?: () => void;
    sample?: { phase?: Phase; ask?: Go; picked?: number; clear?: boolean; results?: Result[]; said?: string };
  } = $props();
  const { held: w, queue, shell, secondYes, failed: unsure } = pickStaffWords(getWords().locale);
  const shows = [
    { value: "everything", label: w.filters.everything }, { value: "pictures", label: w.filters.pictures }, { value: "links", label: w.filters.links },
  ] satisfies { value: HeldShow; label: string }[];
  const notes = { done: "", gone: w.gone, own: w.own, no_file: w.noFile, limited: shell.limited, failed: unsure };

  const start = untrack(() => ({ view, sample }));
  let { rows, next, now } = $state(start.view), show = $state<string>(start.view.show);
  let phase = $state<Phase>(start.sample?.phase ?? (start.view.rows.length ? "ready" : "empty"));
  let picked = $state(start.view.rows.slice(0, start.sample?.picked ?? 0).map(({ id }) => id));
  let ask = $state.raw<Ask | undefined>(start.sample?.ask && { go: start.sample.ask, rows: start.view.rows.slice(0, start.sample.picked || 1) });
  let results = $state<Record<string, Result>>(Object.fromEntries((start.sample?.results ?? []).map((result, i) => [start.view.rows[i]!.id, result])));
  let sending = $state<string[]>([]), toast = $state.raw<{ message: string; retry?: () => void } | undefined>(start.sample?.said ? { message: start.sample.said } : undefined);
  let list: HTMLElement | undefined = $state();
  let opener: HTMLElement | null = null, request = 0;

  const cards = $derived(picked.flatMap(id => rows.find(row => row.id === id) ?? []));

  /** Puts the focus on the card now at this place, or the last one, so keys and the pad go on from where they were. */
  async function focusCard(at: number) {
    await tick();
    const all = [...list?.querySelectorAll<HTMLElement>("[data-held]") ?? []];
    ((all[at] ?? all.at(-1))?.querySelector<HTMLElement>("button, a") ?? list)?.focus();
  }

  async function load(more = false) {
    const mine = ++request, before = more ? rows.length : 0;
    phase = more ? "more" : "loading";
    if (!more) picked = [];
    try {
      const asked = new URLSearchParams({ show, ...more && next && { after: next } });
      const response = await fetch("/api/staff/held?" + asked, { signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
      if (!response.ok) throw new Error();
      const page: HeldQueue = await response.json();
      if (mine !== request) return;
      rows = more ? [...rows, ...page.rows.filter(({ id }) => !rows.some(row => row.id === id))] : page.rows;
      ({ next, now } = page);
      phase = rows.length ? "ready" : "empty";
      if (more) await focusCard(before);
    } catch {
      if (mine === request) phase = more ? "more-failed" : "failed";
    }
  }

  function open(go: Go, about: HeldRow[]) {
    opener = document.activeElement as HTMLElement | null;
    ask = { go, rows: about };
  }
  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    opener?.focus();
  }

  async function press(row: HeldRow, go: Go, reason: string): Promise<Result> {
    try {
      const { status } = await send("/api/staff/held/" + row.id, { method: "POST", body: go === "show" ? { do: go } : { do: go, reason } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      if (status === 404 && row.own) return "own";
      return ({ 204: "done", 409: "gone", 422: "no_file", 429: "limited" } as const)[status] ?? "failed";
    } catch { return "failed"; }
  }

  /** Sends one press for each, a few at a time. Each has its own line in the record, and one that fails stops no other. */
  async function decide(go: Go, about: HeldRow[], reason = "") {
    if (sending.length) return;
    const place = rows.findIndex(({ id }) => id === about[0]!.id);
    ask = toast = undefined;
    sending = about.map(({ id }) => id);
    const said: Result[] = [];
    for (let i = 0; i < about.length; i += 4)
      said.push(...await Promise.all(about.slice(i, i + 4).map(row => press(row, go, reason))));
    about.forEach(({ id }, i) => { results[id] = said[i]!; });
    const done = said.filter(result => result === "done").length, left = about.filter((_, i) => said[i] !== "done" && said[i] !== "gone");
    rows = rows.filter(({ id }) => results[id] !== "done");
    sending = picked = [];
    const many = about.length > 1, all = go === "show" ? w.allShown : w.allKept;
    const message = many ? [done && all(done), left.length && queue.someFailed(left.length)].filter(Boolean).join(" ") : done ? go === "show" ? w.shown : w.kept : "";
    if (message) toast = { message, ...many && left.length && { retry: () => decide(go, left, reason) } };
    if (!rows.length && next) await load();
    else if (!rows.length) phase = "empty";
    await focusCard(place);
  }
</script>

<StaffPage title={w.title} room="held" back="/staff/desk" {phase} {onback} blocked={!!ask}>
  <p>{w.line}</p>
  <Chips label={w.title} chips={shows} bind:value={() => [show], ([value]) => { if (value) show = value; }} onpick={() => load()} />
  <div class="list" tabindex="-1" bind:this={list}>
    {#if phase === "loading"}<Skeleton />
    {:else if phase === "failed"}<FailedState onretry={() => load()} />
    {:else if phase === "empty"}<EmptyState icon="check" title={queue.done} line={show === "everything" ? w.none : undefined} />
    {:else}
      <div class="cards">
        {#each rows as row, i (row.id)}
          <HeldCard {row} {now} picked={picked.includes(row.id)} clear={start.sample?.clear && !i} gone={results[row.id] === "gone"} note={notes[results[row.id] ?? "done"]}
            press={sending.includes(row.id) ? "busy" : sending.length ? "disabled" : "rest"}
            onpick={() => picked = picked.includes(row.id) ? picked.filter(id => id !== row.id) : [...picked, row.id]}
            onshow={() => row.own ? open("show", [row]) : decide("show", [row])} onkeep={() => open("keep-out", [row])} />
        {/each}
      </div>
      {#if next}<LoadMore now={phase === "more" ? "loadingMore" : phase === "more-failed" ? "moreFailed" : "ready"} onmore={() => load(true)} onretry={() => load(true)} />{/if}
    {/if}
  </div>
  {#if cards.length}
    <div class="bar">
      <b role="status">{queue.picked(cards.length)}</b>
      <Button variant="plain" onclick={() => picked = []}>{shell.clear}</Button>
      <Button variant="quiet" onclick={() => open("show", cards)}>{w.showAll}</Button>
      <Button onclick={() => open("keep-out", cards)}>{w.keepAll}</Button>
    </div>
  {/if}
</StaffPage>
{#if ask}
  {@const { go, rows: about } = ask}
  {@const alone = about.some(({ own }) => own) ? [secondYes.solo] : []}
  {@const many = about.length > 1}
  <ReasonCard title={go === "show" ? shell.sure : w.keeping} onclose={close} onpick={reason => decide(go, about, reason)}
    lines={[...many ? [queue.picked(about.length)] : [], ...go === "show" ? [] : [w.keepLine], ...alone]}
    go={go === "show" ? many ? w.showAll : w.show : many ? w.keepAll : w.keep}
    reasons={go === "show" ? undefined : Object.entries(w.reasons).map(([value, title]) => ({ value, title }))
      .filter(({ value }) => value !== "unsafe" || about.every(({ kind }) => kind === "link"))} />
{/if}
{#key toast}{#if toast}<Toast message={toast.message} kind={toast.retry ? "failed" : "plain"} place={cards.length ? "top" : "bottom"} onretry={toast.retry} stays={!!start.sample?.said} />{/if}{/key}

<style>
  .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); outline: none; }
  .cards { display: grid; gap: var(--space-4); grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); }
  .bar { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); padding: var(--space-3) 0; background: var(--felt); }
  .bar b { flex: 1 1 auto; font-weight: var(--weight-strong); }
</style>
