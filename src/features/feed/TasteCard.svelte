<!-- Instagram Reels, feed-a-reels.html#taste and #report. -->
<script lang="ts">
  import { onDestroy, onMount, untrack } from "svelte";
  import { send, taste, type Direction, type TasteKind } from "../actions/actions.browser.ts";
  import { startCommand } from "../../lib/machines/command.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import { pickActionWords } from "../../lib/words/actions/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import Card from "../../lib/ui/Card.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import type { FeedClip } from "./service.ts";

  type Row = { kind: TasteKind; label: string; direction: Direction };
  let {
    game,
    onclose,
    onhide,
    preview,
    removeLabel,
    onremove,
  }: {
    game: Pick<FeedClip, "slug" | "name" | "maker">;
    onclose: () => void;
    removeLabel?: string;
    onremove?: () => void;
    onhide: (slug: string) => void;
    preview?: Row[] | "report" | "thanks";
  } = $props();
  const words = getWords(),
    w = pickActionWords(words.locale).taste;
  const reasons = Object.entries(words.moderation.reasons);
  /** With More and Less off, all that is left is to report the game. */
  const only = hides("taste");
  const initial = untrack(() => preview ?? (only ? "report" : undefined));
  let rows = $state<Row[]>(Array.isArray(initial) ? initial : []);
  let phase = $state<"loading" | "ready" | "saving" | "failed" | "not-learning">(initial ? "ready" : "loading");
  let report = $state<"rest" | "sending" | "failed" | "thanks" | undefined>(
    initial === "report" ? "rest" : initial === "thanks" ? "thanks" : undefined,
  );
  let hidden = $state(!only),
    open = $state(true);
  let pending: ReturnType<typeof startCommand> | undefined;
  const controller = new AbortController();
  onDestroy(() => {
    controller.abort();
    pending?.leave();
  });
  onMount(() => {
    if (!initial) void load();
  });

  async function load() {
    phase = "loading";
    try {
      const response = await fetch("/api/games/" + game.slug + "/taste", {
        signal: waitOrLeave(controller.signal),
      });
      if (!response.ok) throw new Error();
      rows = (await response.json()).rows;
      phase = "ready";
    } catch {
      phase = "failed";
    }
  }

  function pick(row: Row, choice: Direction) {
    const direction = row.direction === choice ? "none" : choice;
    let refused = false;
    pending = startCommand(async id => {
      const response = await taste(id, { game: game.slug, kind: row.kind, direction });
      refused = response.status === 409;
      return response.ok;
    });
    pending.machine.subscribe(state => {
      if (state === "sending" || state === "queued") phase = "saving";
      if (state === "done") {
        row.direction = direction;
        phase = "ready";
      }
      if (state === "failed") phase = refused ? "not-learning" : "failed";
    });
    pending.tap();
  }

  // A failed second step can retry without posting the report twice.
  let posted = false;
  function submit({ reason, other, hide }: { reason: string; other: string; hide: boolean }) {
    if (report === "sending") return;
    const slug = game.slug;
    if (pending?.machine.state === "failed" && report === "failed" && posted && hide) return pending.retry();
    pending = startCommand(async id => {
      if (!posted) {
        const body = { reason: reasons.find(([, label]) => label === reason)?.[0], note: other };
        posted = (await send("/api/games/" + slug + "/report", { method: "POST", body })).ok;
      }
      if (!posted || !hide) return posted;
      const response = await taste(id, { game: slug, kind: "game", direction: "less" });
      return response.ok || response.status === 409;
    });
    pending.machine.subscribe(state => {
      if (state === "sending" || state === "queued") report = "sending";
      if (state === "failed") report = "failed";
      if (state === "done") {
        hidden = hide;
        report = "thanks";
      }
    });
    pending.tap();
  }
</script>

{#if report}
  {#await import("../../lib/ui/ReportCard.svelte") then card}
    <card.default
      bind:open
      title={w.report}
      now={report}
      bind:hidden
      reasons={reasons.filter(([code]) => code !== "other").map(([, label]) => label)}
      hide={only ? undefined : { title: w.stop, line: w.stopLine }}
      gone={w.gone}
      about={"/g/" + game.slug}
      onsend={submit}
      onclose={() => (report === "thanks" && hidden ? onhide(game.slug) : onclose())}
    >
      {#snippet what()}<strong>{game.name}</strong>{/snippet}
    </card.default>
  {:catch}
    <Card open title={w.report} {onclose}>{words.list.didntLoad}</Card>
  {/await}
{:else}
  <Card bind:open title={w.title} {onclose}>
    <div data-taste data-state={phase}>
      {#if phase === "loading"}<Spinner />{/if}
      {#each rows as row (row.kind)}
        <div class="row" data-kind={row.kind} data-direction={row.direction}>
          <span>
            <strong>
              {row.kind === "game" ? game.name : row.kind === "maker" ? (game.maker?.name ?? row.label) : row.label}
            </strong>
            <small>{w[row.kind]}</small>
          </span>
          {#each ["less", "more"] as direction (direction)}
            {@const choice = direction === "less" ? "less" : "more"}
            {@const picked = row.direction === choice}
            <Button
              variant={picked ? "main" : "quiet"}
              aria-pressed={picked}
              state={phase === "saving" || phase === "not-learning" ? "disabled" : "rest"}
              onclick={() => pick(row, choice)}
            >
              {#if picked}<Icon name="check" size="small" />{/if}{w[choice]}
            </Button>
          {/each}
        </div>
      {/each}
      {#if phase === "failed"}
        <Button variant="quiet" onclick={() => (pending ? pending.retry() : load())}>{words.common.tryAgain}</Button>
      {:else if phase === "not-learning"}<p role="status">{w.notLearning}</p>{/if}
    </div>
    {#snippet actions()}
      <div class="foot">
        {#if removeLabel}
          <div class="remove">
            <Button variant="link" wide state={phase === "saving" ? "disabled" : "rest"} onclick={onremove}>
              <Icon name="close" size="small" />{removeLabel}
            </Button>
          </div>
        {/if}
        <Button variant="link" wide state={phase === "saving" ? "disabled" : "rest"} onclick={() => (report = "rest")}>
          <Icon name="flag" size="small" />{w.report}
        </Button>
      </div>
    {/snippet}
  </Card>
{/if}

<style>
  .foot {
    border-top: var(--thin-line) solid var(--quiet-line);
    padding-top: var(--space-1);
  }
  .foot :global(.button) {
    justify-content: start;
    padding: 0;
    text-align: left;
    text-decoration: none;
  }
  .remove {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .remove {
      display: block;
    }
  }
  [data-taste] {
    display: grid;
    gap: var(--space-3);
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) repeat(2, minmax(var(--target), 24%));
    align-items: center;
    gap: var(--space-2);
  }
  .row + .row {
    border-top: var(--thin-line) solid var(--quiet-line);
    padding-top: var(--space-3);
  }
  strong,
  small {
    display: block;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--sage);
  }
  .row :global(.button) {
    padding: 0;
    gap: var(--space-1);
    font-size: var(--text-md);
    min-height: var(--target-small);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    [data-taste] {
      gap: var(--space-1);
    }
    .row + .row {
      padding-top: var(--space-1);
    }
    .row :global(.button) {
      font-size: var(--text-sm);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .row:not(:lang(en)) {
      grid-template-columns: minmax(0, 1fr) repeat(2, 33%);
    }
  }
  /* Sideways the small line stands beside the name, so the rows and Report fit under each other. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .row :global(.button),
    .foot :global(.button) {
      min-height: var(--feed-round-compact);
    }
    .row > span {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      column-gap: var(--space-2);
    }
  }
</style>
