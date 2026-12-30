<!-- Xbox Game Pass, studio.html#versions -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickVersionWords } from "../../../lib/words/versions/index.ts";
  import { post } from "../answers.ts";
  import type { MyEdition } from "./edition.ts";
  import EditionList from "./EditionList.svelte";
  import { called, type VersionRow } from "./called.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  type Notice = { message: string; kind: "undo" | "failed" | "note"; again?: VersionRow };
  let {
    visit = (path: string) => location.assign(path),
    slug,
    name,
    versions,
    editions,
    from,
    asking = null,
    notice: said,
  }: {
    visit?: (path: string) => void;
    slug: string;
    name: string;
    /** The newest first. */ versions: VersionRow[];
    /** The versions players pick beside this one. Null when they didn't load. */ editions?: MyEdition[] | null;
    /** The branch this one comes from (`EditionList`). */ from?: string | null;
    /** For the catalogue: the version the card asks about, and what the toast says. */ asking?: number | null;
    notice?: Notice;
  } = $props();
  const { locale } = getWords(),
    { list: w } = pickVersionWords(locale);
  const base = $derived("/make/" + slug);
  // Going back answers with the whole list, so the page doesn't load again and the toast stays.
  let rows = $state.raw(untrack(() => versions));
  const live = $derived(rows.find(({ state }) => state === "live"));
  let target = $state.raw(untrack(() => versions.find(({ number }) => number === asking)));
  let open = $state(untrack(() => asking !== null)),
    busy = $state(false);
  let notice = $state.raw<Notice | undefined>(untrack(() => said));
  let heading = $state<HTMLElement>();
  const back = $derived(!!target && !!live && target.number < live.number);

  function ask(row: VersionRow) {
    target = row;
    open = true;
  }
  async function use(row: VersionRow) {
    if (busy || !live) return;
    busy = true;
    notice = undefined;
    const from = live,
      failed = row.number < from.number ? w.failedBack(from.label) : w.failedForward(from.label);
    try {
      rows = await post<VersionRow[]>("/api/make/" + slug + "/versions", { number: row.number }, failed);
      notice = { kind: "undo", message: w.now(row.label), again: from };
    } catch (error) {
      const message = error instanceof Error ? error.message : failed;
      notice = message === failed ? { kind: "failed", message, again: row } : { kind: "note", message };
    }
    busy = open = false;
    // The button that was pressed belonged to the version players have now.
    await giveLostFocus(() => heading);
  }
  const line = (row: VersionRow) =>
    row.state === "waiting"
      ? w.waits(row.days)
      : row.state === "sentBack"
        ? w.sentBack(row.days)
        : row.state === "live"
          ? w.has(row.days, row.size)
          : row.state === "unused"
            ? w.unused(row.days, row.size)
            : w.before(row.days, row.size);
</script>

<RoomTop href={base} label={name} />
<section id="versions" class="studio rk-solid" data-state={busy ? "changing" : "ready"}>
  <div class="head">
    <h1 bind:this={heading} tabindex="-1">{w.title}</h1>
    <p class="hint">{w.line}</p>
    <Button onclick={() => visit(base + "/versions/new")}>{w.send}</Button>
  </div>
  <div class="panel list">
    {#each rows as row (row.number)}
      <div
        class="version"
        class:bad={row.state === "sentBack"}
        role="group"
        aria-label={called(row, locale)}
        data-version={row.label}
        data-state={row.state}
      >
        <div class="group">
          <b>{called(row, locale)}</b><span class="hint">{line(row)}</span>
          {#each row.why as why, i (i)}<p class="why">{why}</p>{/each}
        </div>
        <div class="does">
          {#if row.state === "live"}<StatePill kind="live" word={w.live} />
          {:else if row.state === "waiting"}
            <StatePill kind="waiting" word={w.waiting} />
            <Button variant="quiet" onclick={() => visit(base + "/play")}>{w.try}</Button>
          {:else if row.state === "sentBack"}<Button variant="quiet" onclick={() => visit(base)}>{w.again}</Button>
          {:else if row.ready}<Button variant="quiet" onclick={() => ask(row)}>
              {live && row.number > live.number ? w.forward : w.back}
            </Button>{/if}
        </div>
      </div>
    {/each}
    {#if rows.length < 2}<p class="hint">{w.one}</p>{/if}
  </div>
  <p class="hint">{w.note}</p>
  {#if editions !== undefined}<EditionList {slug} {editions} {from} />{/if}
</section>
<ConfirmCard
  bind:open
  question={target ? (back ? w.askBack(target.label) : w.askForward(target.label)) : ""}
  line={target && live ? w.ask(target.label, live.label, back) : ""}
  yes={target ? (back ? w.yesBack(target.label) : w.yesForward(target.label)) : ""}
  keep={live ? w.keep(live.label) : ""}
  state={busy ? "busy" : "rest"}
  onyes={() => target && use(target)}
/>
{#if notice}
  {#key notice}<Toast
      message={notice.message}
      kind={notice.kind}
      stays={!!said}
      ongone={() => (notice = undefined)}
      onundo={() => notice?.again && use(notice.again)}
      onretry={() => notice?.again && use(notice.again)}
    />{/key}
{/if}

<style>
  .head {
    display: grid;
    gap: var(--space-2) var(--space-4);
  }
  .list {
    display: grid;
  }
  .version {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4) 0;
  }
  .version + .version {
    border-top: var(--thin-line) solid var(--wash);
  }
  .version:first-child {
    padding-top: 0;
  }
  .version b {
    overflow-wrap: anywhere;
  }
  .bad {
    padding: var(--space-4) var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
  }
  .version.bad:first-child {
    padding-top: var(--space-4);
  }
  .why {
    color: var(--coral);
    font-weight: var(--weight-strong);
  }
  .does {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .does:empty {
    display: none;
  }
  .version :global(.button.quiet) {
    background: var(--felt);
  }
  .bad :global(.button.quiet) {
    background: var(--felt-raised);
  }
  @media (min-width: 37.5625rem) {
    .head p {
      grid-row: 2;
      grid-column: 1 / -1;
    }
    .head,
    .version {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
    }
  }
</style>
