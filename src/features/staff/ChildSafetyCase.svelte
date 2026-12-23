<!-- One child safety case (staff.html #law.child.case and .reported): what was sent, what we know, and the report, which
     a person makes. The picture shows only after a press and is dropped when the page is left. Reference: Xbox Game Pass. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import CloseForGood, { type Sample as CloseSample } from "./CloseForGood.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import { REPORT_NUMBER, TIP_LINE, type CaseView } from "./rooms/child-safety.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { waited } from "./views.ts";

  type Ask = "report" | "not-harm";
  let { view, onback, sample }: {
    view: CaseView; onback?: () => void; /** For the catalogue. */ sample?: { picture?: string; ask?: Ask; number?: string; failed?: string; close?: CloseSample };
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale), w = words.childSafety;
  const start = untrack(() => ({ view, sample }));
  let picture = $state(start.sample?.picture), number = $state(start.sample?.number ?? ""), wrong = $state(false);
  let ask = $state(start.sample?.ask), busy = $state<Ask | "show" | undefined>(), problem = $state(start.sample?.failed ?? ""), showProblem = $state("");
  /** What this person answered here, before the page is opened again. */
  let closing = $state(false), answer = $state<"reported" | "back" | "deleted" | undefined>(), opener: HTMLElement | null = null, outcome = $state<HTMLElement>();
  const age = (at: string) => waited(at, view.now, locale);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });
  // A report needs the second it happened, and in which time zone.
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "long", timeZone: "UTC" });
  const at = (when: string) => moment.format(new Date(when));

  /** A wrong call clears them, so they leave this page with it. */
  const facts = $derived(answer === "back" || answer === "deleted" ? null : view.facts);
  const known = $derived([
    [w.fact.what, w.kinds[view.kind]], [w.fact.file, view.type], [w.fact.sent, view.sentAt && at(view.sentAt)], [w.fact.seen, view.wasUp ? w.wasUp : w.wasHeld],
    [w.fact.locked, w.lockedBy(at(view.lockedAt), view.lockedBy ?? words.shell.left)], [w.fact.account, view.uploaderId],
    ...facts ? [
      [w.fact.name, facts.name], [w.fact.address, facts.handle && words.shell.address(facts.handle)], [w.fact.phone, facts.phone], [w.fact.paidWith, facts.paidWith],
      [w.fact.adultOn, facts.adultOn && day.format(new Date(facts.adultOn))], [w.fact.place, [facts.country, facts.region].filter(Boolean).join(", ")],
      [w.fact.joined, at(facts.joined)],
      ...facts.signIns.map(({ ip, from, at: began, seen }) => [w.fact.signIn, w.signIn(ip ?? w.unknown, from || w.unknown, at(began), at(seen))]),
    ] : [],
  ].map(([name, value]) => ({ name: name!, value: value || w.unknown })));
  const text = $derived(known.map(({ name, value }) => `${name}: ${value}`).join("\n"));
  const reported = $derived(!!view.reportedAt || answer === "reported");
  const closed = $derived(!!view.notHarmAt || answer === "back" || answer === "deleted");

  function hide() {
    if (picture) URL.revokeObjectURL(picture);
    picture = undefined;
  }
  $effect(() => hide);

  const post = (body: object) => send("/api/staff/child-safety/" + view.id, { method: "POST", body },
    ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
  const said = (status: number) => status === 409 ? words.shell.changed : status === 429 ? words.shell.limited : words.failed;

  async function show() {
    if (busy) return;
    busy = "show";
    showProblem = "";
    try {
      const response = await post({ do: "show" });
      if (response.ok) picture = URL.createObjectURL(await response.blob());
      else showProblem = response.status === 409 || response.status === 429 ? said(response.status) : w.showFailed;
    } catch { showProblem = w.showFailed; }
    busy = undefined;
  }

  function open(event: MouseEvent, what: Ask) {
    problem = "";
    number = number.trim();
    wrong = what === "report" && !REPORT_NUMBER.test(number);
    if (wrong) return;
    opener = event.currentTarget as HTMLElement;
    ask = what;
  }
  async function close() {
    ask = undefined;
    // The page behind the card is shut away until then.
    await tick();
    opener?.focus();
  }

  async function decide(what: Ask) {
    ask = undefined;
    busy = what;
    try {
      const response = await post(what === "report" ? { do: what, number } : { do: what });
      if (!response.ok) problem = said(response.status);
      else if (what === "report") answer = "reported";
      else ({ result: answer } = await response.json() as { result: "back" | "deleted" });
      if (answer && answer !== "reported") hide();
    } catch { problem = words.failed; }
    busy = undefined;
    await tick();
    (outcome ?? opener)?.focus();
  }
</script>

<!-- A browser can keep a left page to show again on Back, so it is left with no picture on it. -->
<svelte:window onpagehide={hide} />

<StaffPage title={words.rooms.child_safety} room="child_safety" back="/staff/child-safety" phase={reported ? "reported" : closed ? "closed" : "ready"} {onback} blocked={!!ask || closing}>
  <h1>{w.kinds[view.kind]}</h1>
  <p class="rule">{w.rule}</p>
  {#if view.moving && !closed}<p role="status">{w.moving}</p>{/if}
  {#if !closed}
    <Tile title={w.picture}>
      {#if picture}
        <img src={picture} alt={w.picture} draggable="false" />
        <Button wide variant="quiet" onclick={hide}>{w.hide}</Button>
      {:else}
        <p class="hint">{w.showLine}</p>
        {#if showProblem}<FieldError text={showProblem} />{/if}
        <Button wide variant="quiet" state={busy === "show" ? "busy" : busy ? "disabled" : "rest"} busyWord={w.showing} onclick={show}>{w.show}</Button>
      {/if}
    </Tile>
  {/if}
  <Tile title={w.facts}>
    <p class="hint">{facts ? w.factsLine : w.factsCleared}</p>
    <CopyButton {text} label={w.copy} />
    <dl>{#each known as { name, value }, i (i)}<div><dt>{name}</dt><dd>{value}</dd></div>{/each}</dl>
  </Tile>
  {#snippet side()}
    <div inert={!!ask || closing}><Tile title={w.report}>
      {#if reported}
        <p bind:this={outcome} tabindex="-1" role="status"><b>{w.by(answer ? w.you : view.reportedBy ?? words.shell.left, age(view.reportedAt ?? new Date(view.now).toISOString()))}</b></p>
        <p>{w.numberWas(view.reportNumber ?? number)}</p>
      {:else if closed}
        <p bind:this={outcome} tabindex="-1" role="status"><b>{answer === "back" ? w.back : answer === "deleted" ? w.deleted : w.closed(age(view.notHarmAt!))}</b></p>
      {:else}
        <p>{w.reportLine}</p>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The tip line's own site. -->
        <a class="go" href={TIP_LINE.address} target="_blank" rel="noopener noreferrer">{w.go}</a>
        <p class="hint">{w.newTab} <a href="tel:+{TIP_LINE.phone.replaceAll("-", "")}">{w.call(TIP_LINE.phone)}</a></p>
        <TextField label={w.number} bind:value={number} autocomplete="off" error={wrong ? w.numberWrong : undefined} oninput={() => wrong = false} />
        {#if problem}<FieldError text={problem} />{/if}
        <Button wide state={busy === "report" ? "busy" : busy ? "disabled" : "rest"} busyWord={words.shell.saving} onclick={event => open(event, "report")}>{w.done}</Button>
        <Button wide variant="plain" state={busy === "not-harm" ? "busy" : busy ? "disabled" : "rest"} busyWord={words.shell.saving} onclick={event => open(event, "not-harm")}>{w.wrong}</Button>
      {/if}
    </Tile></div>
    {#if reported && view.standing && facts}<CloseForGood id={view.id} account={view.uploaderId} name={facts.name} standing={view.standing} sample={start.sample?.close} bind:asking={closing} />{/if}
  {/snippet}
</StaffPage>
{#if ask}
  {@const what = ask}
  <ReasonCard title={what === "report" ? w.sure(number) : w.wrongSure} lines={what === "report" ? [w.sureLine] : [view.standing ? w.wrongLine : w.wrongGone, w.wrongClears]}
    go={what === "report" ? w.done : w.wrong} onclose={close} onpick={() => decide(what)} />
{/if}

<style>
  /* The report makes this column taller than a sideways phone. Stuck in place, its last button could not be scrolled to. */
  :global(.staff[data-staff-room="child_safety"] aside) { position: static; }
  /* A control that takes the focus stays clear of the top row. */
  :global(.staff[data-staff-room="child_safety"] main :is(button, a, input)) { scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-2); }
  .rule { color: var(--coral-light); font-weight: var(--weight-strong); }
  .hint { color: var(--sage); font-size: var(--text-sm); }
  img { display: block; width: 100%; max-height: 70vh; border-radius: var(--radius-field); background: var(--felt); object-fit: contain; }
  dl { display: grid; gap: var(--space-3); margin: 0; }
  dt { color: var(--sage); font-size: var(--text-sm); }
  dd { margin: 0; user-select: text; }
  a { display: inline-grid; align-items: center; min-height: var(--target); color: var(--pay-light); }
  .go { justify-items: center; padding: var(--space-2) var(--space-5); border-radius: var(--radius-button); background: var(--pay); color: var(--chalk); font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text); text-align: center; text-decoration: none; }
  p:focus { outline: none; }
</style>
