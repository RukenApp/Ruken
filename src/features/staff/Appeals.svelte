<!-- Asks to look again (staff.html #review1.appeal, "What the maker says" and "First no"): what the person says, what was
     decided and by whom, the way to the thing it is about, then a button for each answer that names what it does. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import ReviewClip from "./ReviewClip.svelte";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import KeepClear from "./KeepClear.svelte";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { LOOK_WHY_LONGEST, type LookRow, type LookView } from "./rooms/appeals.browser.ts";
  import { accountAddress } from "./rooms/find.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, pageReasons, waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Go = "change" | "keep";
  type Sample = { go: Go; typed?: string; saving?: boolean; says?: string };
  let {
    view,
    sample,
    onback,
  }: { view: LookView; /** For the catalogue: the card of the first ask. */ sample?: Sample; onback?: () => void } =
    $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.lookAgain,
    { shell } = words;
  const first = untrack(() => sample);
  let rows = $derived(view.rows);
  let open = $state<{ row: LookRow; go: Go } | undefined>(
    untrack(() => first && view.rows[0] && { row: view.rows[0], go: first.go }),
  );
  let typed = $state(first?.typed ?? ""),
    saving = $state(!!first?.saving),
    says = $state(first?.says ?? ""),
    said = $state(""),
    language = $state(false);
  let list: HTMLElement,
    news = $state<HTMLElement>();

  const kinds: Record<LookRow["kind"], string> = {
    ...words.queue.kinds,
    ...w.kinds,
    fan_clip: pickCreatorDeskWords(locale).lookAgain.kind,
  };
  /** A suspension with no end is an account that is closed. */
  const kind = ({ kind, shown }: LookRow) => (kind === "hold" && !shown ? w.closed : kinds[kind]);
  const who = (name: string | null) => name ?? shell.left;
  const firsts = ({ first }: LookRow) =>
    first.names.length ? new Intl.ListFormat(locale).format(first.names.map(who)) : shell.system;
  function reason({ kind, reason: code, sentBack }: LookRow) {
    if (sentBack)
      return Object.entries(pickCreatorsWords(locale).why).find(([key]) => key === code)?.[1].what ?? shell.other;
    if (kind === "fan_clip")
      return (
        Object.entries(pickCreatorDeskWords(locale).report.why).find(([key]) => key === code)?.[1].label ?? shell.other
      );
    if (kind === "game") return code || shell.other;
    const said: Record<string, string> =
      kind === "hold" || kind === "strike"
        ? words.standing.reasons
        : kind === "page"
          ? pageReasons(locale)
          : kind === "photo" || kind === "banner" || kind === "link"
            ? words.held.reasons
            : words.reasons;
    return Object.hasOwn(said, code) ? said[code] : shell.other;
  }
  const shown = ({ kind, shown }: LookRow) =>
    kind === "photo" || kind === "banner"
      ? w.noPicture
      : kind === "hold"
        ? shown
          ? w.until(dayOf(shown, locale))
          : w.forGood
        : kind === "strike"
          ? shown
            ? w.wasUntil(dayOf(shown, locale))
            : w.warning
          : shown;
  /** The names of the two answers: what each does to this one. One its owner had taken off themselves only stops being kept down. */
  const { heldClip: held, lookAgain } = pickCreatorDeskWords(locale);
  const go = ({ kind, shown, wasOff, sentBack }: LookRow) =>
    sentBack
      ? { change: held.show, keep: held.kept }
      : kind === "fan_clip"
        ? lookAgain
        : wasOff
          ? w.go.off
          : kind === "hold" && !shown
            ? w.go.closed
            : kind === "photo" || kind === "banner"
              ? w.go.picture
              : kind === "page" || kind === "game" || kind === "link" || kind === "strike" || kind === "hold"
                ? w.go[kind]
                : w.go.post;
  /** What a changed call does that its button doesn't say. */
  const does = ({ kind, shown, wasOff, strike }: LookRow) =>
    wasOff
      ? w.stillOff
      : kind === "game"
        ? w.gameToo
        : kind === "strike"
          ? w.strikeGone
          : kind !== "hold"
            ? ""
            : (shown ? w.opens : w.numberToo) + (strike ? " " + w.strikeToo : "");

  function close() {
    const was = open;
    open = undefined;
    typed = says = "";
    void tick().then(() =>
      giveFocus(list.querySelector<HTMLElement>(`[data-look="${was?.row.id}"] [data-go=${was?.go}]`), {
        preventScroll: true,
      }),
    );
  }
  async function press() {
    if (saving || !open) return;
    if (!typed.trim()) {
      says = shell.noWhy;
      return;
    }
    const { row, go } = open;
    saving = true;
    let status = 0;
    try {
      ({ status } = await send(
        "/api/staff/appeals/" + row.id,
        { method: "PUT", body: { do: go, why: typed.trim() } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      ));
    } catch {
      /* No answer came. It may have been kept, so nobody is told that nothing changed. */
    }
    saving = false;
    // One that is over, or was answered by someone else, leaves the list too.
    if (status !== 200 && status !== 404 && status !== 409) {
      says = status === 429 ? shell.limited : status >= 400 && status < 500 ? shell.nogo : words.failed;
      return;
    }
    said = status === 200 ? (go === "change" ? w.changed : w.kept) : shell.changed;
    rows = rows.filter(({ id }) => id !== row.id);
    open = undefined;
    typed = says = "";
    // The button that had the focus went with its ask.
    await tick();
    giveFocus(news);
  }
</script>

<KeepClear />
<StaffPage
  title={words.reports}
  room="reports"
  back="/staff/reports"
  phase={rows.length ? "ready" : "empty"}
  {onback}
  blocked={!!open}
>
  <h1>{w.title}</h1>
  <p>{w.line}</p>
  {#if said}<p role="status" tabindex="-1" bind:this={news}>{said}</p>{/if}
  <div class="list" bind:this={list}>
    {#each rows as row (row.id)}
      {@const about = shown(row)}
      <article
        data-look={row.id}
        data-kind={row.kind}
        data-state={open?.row.id === row.id ? "asking" : row.seat === "first" ? "yours" : "rest"}
      >
        <Tile title={kind(row) + " · " + who(row.who.name)}>
          <dl>
            <dt>{w.says}</dt>
            <dd>{row.says}</dd>
            <dt>{w.why}</dt>
            <dd>{reason(row)}</dd>
            {#if row.note}<dt>{w.noted}</dt>
              <dd>{row.note}</dd>{/if}
            {#if about}<dt>{w.was}</dt>
              <dd>{about}</dd>{/if}
          </dl>
          <p class="hint">
            {#if row.first.names.length}{w.first(firsts(row), dayOf(row.first.at, locale))} ·
            {/if}{waited(row.at, view.now, locale)}
          </p>
          {#if row.seat === "first"}<p class="hint">{w.yours}</p>
          {:else}
            {#if row.first.names.length}<p class="hint">{row.seat === "alone" ? w.solo : w.last(firsts(row))}</p>{/if}
          {/if}
          <div>
            {#if row.sentBack}<ReviewClip title={kind(row)} {...row.sentBack} />{/if}
            {#if row.clip}<Row icon="flag" title={kind(row)} href={"/staff/reports/clip/" + row.clip} />{/if}
            {#if row.handle}<Row
                icon="you"
                title={words.pageCase.page}
                line={shell.address(row.handle)}
                href={"/staff/reports/page/" + row.handle}
              />{/if}
            {#if accountAddress(row.who.id)}<Row
                icon="you"
                title={words.safety.open}
                href={accountAddress(row.who.id)}
              />{/if}
          </div>
          {#if row.seat !== "first"}
            <Button wide data-go="change" onclick={() => (open = { row, go: "change" })}>{go(row).change}</Button>
            <Button wide variant="quiet" data-go="keep" onclick={() => (open = { row, go: "keep" })}>
              {go(row).keep}
            </Button>
          {/if}
        </Tile>
      </article>
    {:else}<EmptyState icon="check" title={w.none} />{/each}
  </div>
</StaffPage>
{#if open}
  {@const { row, go: answer } = open}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={row.seat === "alone" ? shell.sure : answer === "change" ? w.changing : w.keeping}
    busy={saving}
    holdsWords={!!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={close}
  >
    <p>{kind(row)} · {who(row.who.name)}</p>
    {#if answer === "change" && does(row)}<p>{does(row)}</p>{/if}
    {#if answer === "change" && row.kind === "game"}<p>{w.gameLost}</p>{/if}
    <TextArea label={w.say} most={LOOK_WHY_LONGEST} disabled={saving} bind:value={typed} oninput={() => (says = "")} />
    {#snippet actions()}
      <p class="hint">{row.seat === "alone" ? w.solo + " " + w.hint : w.hint}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button wide state={saving ? "busy" : "rest"} busyWord={shell.saving} onclick={press}>{go(row)[answer]}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  dl {
    display: grid;
    gap: var(--space-1);
    margin: 0;
  }
  dt {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  dd {
    margin: 0 0 var(--space-2);
    white-space: pre-line;
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
